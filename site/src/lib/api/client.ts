import createClient from "openapi-fetch";

import type { paths } from "./generated/schema";
import type { SseEventMap, SseEventsByPath, SsePath } from "./generated/sse";

export type { paths } from "./generated/schema";
export type { SseEventMap, SseEventsByPath, SsePath } from "./generated/sse";

// Base URL vazia por padrao (mesma origem / BFF na Vercel; URL do backend nunca e exposta no cliente).
const DEFAULT_API_BASE_URL = "";

/**
 * Cliente HTTP tipado gerado a partir de `openapi.public.json` via `openapi-fetch`.
 * Zero dependencia de pacotes privados.
 */
export function createPolvoApiClient(baseUrl: string = DEFAULT_API_BASE_URL) {
  return createClient<paths>({ baseUrl });
}

export const apiClient = createPolvoApiClient();

type GetSsePath = {
  [P in SsePath]: "get" extends keyof SseEventsByPath[P] ? P : never;
}[SsePath];

type PostSsePath = {
  [P in SsePath]: "post" extends keyof SseEventsByPath[P] ? P : never;
}[SsePath];

type JsonRequestBody<P extends keyof paths, M extends "post"> =
  paths[P] extends Record<M, { requestBody?: { content: { "application/json": infer B } } }>
    ? B
    : unknown;

/**
 * Assina uma rota SSE `GET` via `EventSource` com payloads tipados por `SseEventsByPath`.
 */
export function subscribeGetSse<P extends GetSsePath>(
  path: P,
  handlers: {
    baseUrl?: string;
    onEvent: <E extends keyof SseEventMap<P, "get"> & string>(
      event: E,
      data: SseEventMap<P, "get">[E],
    ) => void;
    onError?: (error: Event) => void;
    events?: Array<keyof SseEventMap<P, "get"> & string>;
  },
): () => void {
  const base = (handlers.baseUrl ?? DEFAULT_API_BASE_URL).replace(/\/$/, "");
  const source = new EventSource(`${base}${path}`);
  const eventNames = handlers.events ?? (["message"] as Array<keyof SseEventMap<P, "get"> & string>);

  const listeners = new Map<string, (ev: MessageEvent) => void>();

  for (const eventName of eventNames) {
    const listener = (ev: MessageEvent) => {
      try {
        const parsed = JSON.parse(ev.data) as SseEventMap<P, "get">[typeof eventName];
        handlers.onEvent(eventName, parsed);
      } catch {
        // Ignora keepalives ou payloads nao-JSON.
      }
    };
    listeners.set(eventName, listener);
    if (eventName === "message") {
      source.onmessage = listener;
    } else {
      source.addEventListener(eventName, listener as EventListener);
    }
  }

  if (handlers.onError) {
    source.onerror = handlers.onError;
  }

  return () => {
    for (const [eventName, listener] of listeners) {
      if (eventName !== "message") {
        source.removeEventListener(eventName, listener as EventListener);
      }
    }
    source.close();
  };
}

/**
 * Consome uma rota SSE `POST` (ex.: `/v1/chat/stream`) com corpo de requisicao e eventos
 * de stream 100% tipados a partir do OpenAPI (`x-sse-events`).
 */
export async function streamPostSse<P extends PostSsePath>(
  path: P,
  options: {
    baseUrl?: string;
    body: JsonRequestBody<P, "post">;
    headers?: Record<string, string>;
    turnstileToken?: string;
    signal?: AbortSignal;
    onEvent: <E extends keyof SseEventMap<P, "post"> & string>(
      event: E,
      data: SseEventMap<P, "post">[E],
    ) => void;
    onDone?: () => void;
  },
): Promise<Response> {
  const base = (options.baseUrl ?? DEFAULT_API_BASE_URL).replace(/\/$/, "");
  const response = await fetch(`${base}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(options.turnstileToken ? { "x-turnstile-token": options.turnstileToken } : {}),
      ...(options.headers ?? {}),
    },
    body: JSON.stringify(options.body),
    signal: options.signal,
  });

  if (!response.ok || !response.body) {
    return response;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let currentEvent = "message";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let nlIdx: number;
      while ((nlIdx = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, nlIdx).replace(/\r$/, "");
        buffer = buffer.slice(nlIdx + 1);

        if (line === "") {
          currentEvent = "message";
          continue;
        }
        if (line.startsWith(":")) continue;
        if (line.startsWith("event:")) {
          currentEvent = line.slice(6).trim() || "message";
          continue;
        }
        if (line.startsWith("data:")) {
          const payload = line.slice(5).trim();
          if (payload === "[DONE]") {
            options.onDone?.();
            continue;
          }
          try {
            const parsed = JSON.parse(payload);
            options.onEvent(
              currentEvent as keyof SseEventMap<P, "post"> & string,
              parsed as SseEventMap<P, "post">[keyof SseEventMap<P, "post"> & string],
            );
          } catch {
            // Ignora linhas de dados nao-JSON.
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  return response;
}
