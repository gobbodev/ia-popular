import { useSyncExternalStore } from "react";
import { syncTurnstileRequired } from "./chat/turnstile";
import { markTaxado } from "./taxado";

export type GpuStatus = "idle" | "starting" | "ready" | "stopping" | "error";

export type ChatStatus = {
  /** undefined = ainda nao sabemos; false = chat em pausa. */
  enabled?: boolean;
  gpuStatus?: GpuStatus;
  canWake: boolean;
  restingMessage?: string;
  preview: boolean;
  quotaMessage: string | null;
  version?: string;
  contextWindow?: number;
  maxMessageChars: number;
  vpnTokens: number;
};

const POLL_NORMAL_MS = 30_000;
const POLL_TRANSITION_MS = 10_000;
const QUOTA_FALLBACK = "Você atingiu sua cota de tokens. Tente novamente mais tarde.";
// Os limites valem ate a primeira resposta da API.
const INITIAL: ChatStatus = {
  canWake: false,
  preview: false,
  quotaMessage: null,
  maxMessageChars: 640,
  vpnTokens: 1300,
};

let snapshot = INITIAL;
let inFlight: Promise<void> | null = null;
let stopPolling: (() => void) | null = null;
let reschedulePoll: (() => void) | null = null;
const listeners = new Set<() => void>();

export function isTransitioningGpuStatus(gpuStatus?: GpuStatus): boolean {
  return gpuStatus === "starting" || gpuStatus === "stopping";
}

function pollDelayMs(gpuStatus?: GpuStatus): number {
  return isTransitioningGpuStatus(gpuStatus) ? POLL_TRANSITION_MS : POLL_NORMAL_MS;
}

function update(patch: Partial<ChatStatus>) {
  const keys = Object.keys(patch) as (keyof ChatStatus)[];
  if (keys.every(key => snapshot[key] === patch[key])) return;
  const wasTransitioning = isTransitioningGpuStatus(snapshot.gpuStatus);
  snapshot = { ...snapshot, ...patch };
  const isNowTransitioning = isTransitioningGpuStatus(snapshot.gpuStatus);
  if (wasTransitioning !== isNowTransitioning) {
    reschedulePoll?.();
  }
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
      canWake: data.canWake === true,
      restingMessage: text(data.restingMessage),
      preview: data.preview === true,
      quotaMessage: data.quotaExceeded === true ? text(data.quotaMessage) ?? QUOTA_FALLBACK : null,
      version: text(data.activeModelVersion),
      contextWindow: positive(data.contextWindowTokens),
      maxMessageChars: positive(data.limits?.maxMessageChars) ?? INITIAL.maxMessageChars,
      vpnTokens: positive(data.limits?.vpnTokensPer8Hours) ?? INITIAL.vpnTokens,
    });
  } catch {
    // Uma falha passageira nao fecha um chat que ja estava aberto.
    update({ gpuStatus: "error", canWake: false, enabled: snapshot.enabled ?? false });
  }
}

/** Consulta o status agora. Chamadas simultaneas dividem a mesma resposta. */
export function refreshStatus(): Promise<void> {
  inFlight ??= load().finally(() => { inFlight = null; });
  return inFlight;
}

/** Aplica imediatamente o retorno de POST /api/wake e acelera o polling quando em transicao. */
export function applyWakeStatus(gpuStatus: GpuStatus, chatEnabled: boolean) {
  update({ gpuStatus, enabled: chatEnabled });
}

/** A API recusou uma mensagem por cota: vale na hora, sem esperar a proxima consulta. */
export function reportQuota(message?: string) {
  update({ quotaMessage: text(message) ?? QUOTA_FALLBACK });
}

function startPolling() {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let active = true;

  const schedule = () => {
    if (timer) clearTimeout(timer);
    if (!active) return;
    timer = setTimeout(() => {
      timer = null;
      if (!active) return;
      if (!document.hidden) {
        void refreshStatus().finally(schedule);
      } else {
        schedule();
      }
    }, pollDelayMs(snapshot.gpuStatus));
  };

  const refreshNow = () => {
    void refreshStatus().finally(schedule);
  };

  const onVisibility = () => {
    if (!document.hidden && isTransitioningGpuStatus(snapshot.gpuStatus)) {
      refreshNow();
    }
  };

  reschedulePoll = schedule;
  refreshNow();
  window.addEventListener("focus", refreshNow);
  document.addEventListener("visibilitychange", onVisibility);

  return () => {
    active = false;
    if (timer) clearTimeout(timer);
    if (reschedulePoll === schedule) reschedulePoll = null;
    window.removeEventListener("focus", refreshNow);
    document.removeEventListener("visibilitychange", onVisibility);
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
