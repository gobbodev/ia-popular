import { useSyncExternalStore } from "react";
import { syncTurnstileRequired } from "./chat/turnstile";
import { markTaxado } from "./taxado";

export type GpuStatus = "idle" | "starting" | "ready" | "error";

export type ChatStatus = {
  /** undefined = ainda nao sabemos; false = chat em pausa. */
  enabled?: boolean;
  gpuStatus?: GpuStatus;
  preview: boolean;
  quotaMessage: string | null;
  version?: string;
  contextWindow?: number;
  maxMessageChars: number;
  vpnTokens: number;
};

const POLL_MS = 30_000;
const QUOTA_FALLBACK = "Você atingiu sua cota de tokens. Tente novamente mais tarde.";
// Os limites valem ate a primeira resposta da API.
const INITIAL: ChatStatus = { preview: false, quotaMessage: null, maxMessageChars: 640, vpnTokens: 1300 };

let snapshot = INITIAL;
let inFlight: Promise<void> | null = null;
let stopPolling: (() => void) | null = null;
const listeners = new Set<() => void>();

function update(patch: Partial<ChatStatus>) {
  const keys = Object.keys(patch) as (keyof ChatStatus)[];
  if (keys.every(key => snapshot[key] === patch[key])) return;
  snapshot = { ...snapshot, ...patch };
  for (const listener of listeners) listener();
}

const positive = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : undefined;
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : undefined);

async function load() {
  try {
    const response = await fetch("/api/status", { cache: "no-store", signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error("Status unavailable");
    const data = await response.json();
    if (typeof data.chatEnabled !== "boolean") throw new Error("Invalid status");
    if (data.vpnDetected === true) markTaxado();
    syncTurnstileRequired(typeof data.turnstileRequired === "boolean" ? data.turnstileRequired : true);
    update({
      enabled: data.chatEnabled,
      gpuStatus: data.gpuStatus,
      preview: data.preview === true,
      quotaMessage: data.quotaExceeded === true ? text(data.quotaMessage) ?? QUOTA_FALLBACK : null,
      version: text(data.activeModelVersion),
      contextWindow: positive(data.contextWindowTokens),
      maxMessageChars: positive(data.limits?.maxMessageChars) ?? INITIAL.maxMessageChars,
      vpnTokens: positive(data.limits?.vpnTokensPer8Hours) ?? INITIAL.vpnTokens,
    });
  } catch {
    // Uma falha passageira nao fecha um chat que ja estava aberto.
    update({ gpuStatus: "error", enabled: snapshot.enabled ?? false });
  }
}

/** Consulta o status agora. Chamadas simultaneas dividem a mesma resposta. */
export function refreshStatus(): Promise<void> {
  inFlight ??= load().finally(() => { inFlight = null; });
  return inFlight;
}

/** A API recusou uma mensagem por cota: vale na hora, sem esperar a proxima consulta. */
export function reportQuota(message?: string) {
  update({ quotaMessage: text(message) ?? QUOTA_FALLBACK });
}

function startPolling() {
  const refresh = () => void refreshStatus();
  refresh();
  const interval = setInterval(() => { if (!document.hidden) refresh(); }, POLL_MS);
  window.addEventListener("focus", refresh);
  return () => {
    clearInterval(interval);
    window.removeEventListener("focus", refresh);
  };
}

export const getStatus = () => snapshot;

export function subscribeStatus(listener: () => void) {
  listeners.add(listener);
  stopPolling ??= startPolling();
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    stopPolling?.();
    stopPolling = null;
  };
}

/** Status compartilhado. Consulta a API enquanto algum componente estiver usando. */
export function useChatStatus(): ChatStatus {
  return useSyncExternalStore(subscribeStatus, getStatus, () => INITIAL);
}
