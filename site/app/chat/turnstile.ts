import { useSyncExternalStore } from "react";

export const TURNSTILE_SITE_KEY = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "").trim();
export const TURNSTILE_ENABLED = TURNSTILE_SITE_KEY.length > 0;

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      appearance?: "always" | "execute" | "interaction-only";
      theme?: "light" | "dark" | "auto";
      size?: "normal" | "compact" | "flexible";
      "refresh-expired"?: "auto" | "manual" | "never";
      "refresh-timeout"?: "auto" | "manual" | "never";
      callback?: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
      "before-interactive-callback"?: () => void;
      "after-interactive-callback"?: () => void;
    },
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

interface TurnstileSnapshot {
  token: string | null;
  expired: boolean;
  /** null = aguardando /api/status inicial; false = sessao ja validada no backend (passe 1h); true = precisa validar */
  required: boolean | null;
}

let snapshot: TurnstileSnapshot = {
  token: null,
  expired: false,
  required: TURNSTILE_ENABLED ? null : false,
};
let activeWidgetId: string | null = null;
const listeners = new Set<() => void>();

export function setActiveWidget(id: string | null) {
  activeWidgetId = id;
}

function notify() {
  for (const listener of listeners) listener();
}

export function updateTurnstile(patch: Partial<TurnstileSnapshot>) {
  const next = { ...snapshot, ...patch };
  if (
    next.token === snapshot.token &&
    next.expired === snapshot.expired &&
    next.required === snapshot.required
  ) {
    return;
  }
  snapshot = next;
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): TurnstileSnapshot {
  return snapshot;
}

const SERVER_SNAPSHOT: TurnstileSnapshot = {
  token: null,
  expired: false,
  required: TURNSTILE_ENABLED ? null : false,
};

export function getTurnstileToken(): string | null {
  return snapshot.token;
}

export function syncTurnstileRequired(required: boolean): void {
  if (!TURNSTILE_ENABLED) return;
  if (!required) {
    updateTurnstile({ required: false, token: null, expired: false });
  } else if (snapshot.required === null) {
    updateTurnstile({ required: true });
  }
}

export function markTurnstileVerified(): void {
  if (!TURNSTILE_ENABLED) return;
  updateTurnstile({ required: false, token: null, expired: false });
}

export function requireTurnstileReverify(): void {
  if (!TURNSTILE_ENABLED) return;
  updateTurnstile({ required: true, token: null, expired: false });
  if (typeof window !== "undefined" && window.turnstile && activeWidgetId) {
    try {
      window.turnstile.reset(activeWidgetId);
    } catch {
      // Widget sera remontado automaticamente pelo React se estava desmontado.
    }
  }
}

export function refreshTurnstileIfExpired(): void {
  if (!TURNSTILE_ENABLED || snapshot.required !== true || !snapshot.expired) return;
  updateTurnstile({ expired: false, token: null });
  if (typeof window !== "undefined" && window.turnstile && activeWidgetId) {
    try {
      window.turnstile.reset(activeWidgetId);
    } catch {
      // silencioso
    }
  }
}

export function ensureTurnstileForWake(): void {
  if (!TURNSTILE_ENABLED) return;
  if (snapshot.required === true && snapshot.token && !snapshot.expired) return;
  updateTurnstile({ required: true, token: null, expired: false });
}

export function useTurnstile(): TurnstileSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
}

export function useTurnstileReady(): boolean {
  const state = useTurnstile();
  if (!TURNSTILE_ENABLED) return true;
  if (state.required === false) return true;
  return Boolean(state.token);
}

/** Acordar a GPU exige sempre um token Turnstile valido (mesmo se ja houve passe antigo). */
export function useWakeTurnstileReady(): boolean {
  const state = useTurnstile();
  if (!TURNSTILE_ENABLED) return true;
  return Boolean(state.token) && !state.expired;
}
