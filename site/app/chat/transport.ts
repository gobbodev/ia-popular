import { DefaultChatTransport } from "ai";
import { refreshStatus, reportQuota } from "../status";
import { markTaxado } from "../taxado";
import type { PolvoMessage } from "./history";
import { messageText } from "./message-text";
import { getTurnstileToken, markTurnstileVerified, requireTurnstileReverify, TURNSTILE_ENABLED } from "./turnstile";

/** Recusa com uma mensagem propria para mostrar na conversa. */
export class ChatNotice extends Error {}
/** Fila cheia: a mensagem nao foi aceita e volta para o campo. */
export class ChatBusy extends ChatNotice {}
export const BUSY_MESSAGE = "Tá todo mundo querendo falar comigo agora. Tenta de novo daqui a pouco!";

type ErrorBody = { code?: string; message?: string; details?: { vpnDetected?: boolean } };

const QUOTA_CODES = new Set(["VPN_TOKEN_QUOTA_EXCEEDED", "TOKEN_QUOTA_EXCEEDED", "DAILY_MESSAGE_LIMIT"]);
const PAGE_LOADED_AT = Date.now();
let incognitoHint: Promise<boolean> | null = null;

async function detectIncognito(): Promise<boolean> {
  try {
    // Em Chromium, abas anonimas costumam expor cota bem menor (< 1.5 GB) que abas normais.
    const quota = (await navigator.storage?.estimate?.())?.quota;
    return typeof quota === "number" && quota > 0 && quota < 1_500_000_000;
  } catch {
    return false;
  }
}

async function buildHeaders(base?: HeadersInit): Promise<Headers> {
  const headers = new Headers(base);
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (timeZone) headers.set("x-polvo-tz", timeZone);
  } catch {
    // Sem fuso, a API usa o padrao dela.
  }
  if (navigator.webdriver === true) headers.set("x-polvo-webdriver", "1");
  incognitoHint ??= detectIncognito();
  if (await incognitoHint) headers.set("x-polvo-incognito", "1");
  headers.set("x-polvo-page-age-ms", String(Math.max(0, Date.now() - PAGE_LOADED_AT)));
  const token = TURNSTILE_ENABLED ? getTurnstileToken() : null;
  if (token) headers.set("x-turnstile-token", token);
  return headers;
}

async function readError(response: Response): Promise<ErrorBody> {
  try {
    return (await response.clone().json()) ?? {};
  } catch {
    return {};
  }
}

function waitText(retryAfter: string | null) {
  const seconds = Number(retryAfter);
  return seconds > 0 && Number.isFinite(seconds) ? `em ${Math.ceil(seconds)} s` : "daqui a pouco";
}

/** Traduz as recusas da API. Erro sem tratamento segue para o AI SDK. */
async function checkResponse(response: Response): Promise<void> {
  switch (response.status) {
    case 400:
    case 403: {
      const { code } = await readError(response);
      if (code !== "CAPTCHA_MISSING" && code !== "CAPTCHA_FAILED") return;
      requireTurnstileReverify();
      throw new ChatNotice("Verificação anti-bot expirou. Aguarde um instante e tente de novo.");
    }
    case 413:
      throw new ChatNotice("Essa conversa ficou grande demais pra mim. Começa uma nova!");
    case 429: {
      const { code, message, details } = await readError(response);
      if (code === "VPN_TOKEN_QUOTA_EXCEEDED" || details?.vpnDetected === true) markTaxado();
      if (code && QUOTA_CODES.has(code)) reportQuota(message);
      throw new ChatNotice(
        message || `Opa, muita mensagem de uma vez! Tente de novo ${waitText(response.headers.get("Retry-After"))}.`,
      );
    }
    case 503: {
      const { code, message } = await readError(response);
      if (code === "CHAT_BUSY") throw new ChatBusy(message || BUSY_MESSAGE);
      void refreshStatus();
    }
  }
}

export const transport = new DefaultChatTransport<PolvoMessage>({
  api: "/api/chat",
  async fetch(url, options) {
    const response = await fetch(url, { ...options, headers: await buildHeaders(options?.headers) });
    if (response.ok) markTurnstileVerified();
    else await checkResponse(response);
    return response;
  },
  prepareSendMessagesRequest({ messages, id }) {
    const cleaned = messages
      .map(message => ({ role: message.role, content: messageText(message).trim() }))
      .filter(message => message.content.length > 0);
    return { body: { id, messages: cleaned } };
  },
});
