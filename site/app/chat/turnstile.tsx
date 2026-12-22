"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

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

const SCRIPT_ID = "cf-turnstile-script";
const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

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

function notify() {
  for (const listener of listeners) listener();
}

function updateSnapshot(patch: Partial<TurnstileSnapshot>) {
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
    updateSnapshot({ required: false, token: null, expired: false });
  } else if (snapshot.required === null) {
    updateSnapshot({ required: true });
  }
}

export function markTurnstileVerified(): void {
  if (!TURNSTILE_ENABLED) return;
  updateSnapshot({ required: false, token: null, expired: false });
}

export function requireTurnstileReverify(): void {
  if (!TURNSTILE_ENABLED) return;
  updateSnapshot({ required: true, token: null, expired: false });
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
  updateSnapshot({ expired: false, token: null });
  if (typeof window !== "undefined" && window.turnstile && activeWidgetId) {
    try {
      window.turnstile.reset(activeWidgetId);
    } catch {
      // silencioso
    }
  }
}

export function useTurnstileReady(): boolean {
  const state = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
  if (!TURNSTILE_ENABLED) return true;
  if (state.required === false) return true;
  return Boolean(state.token);
}

function loadTurnstileScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      if (window.turnstile) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Turnstile script failed")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Turnstile script failed"));
    document.head.appendChild(script);
  });
}

/**
 * Widget Cloudflare Turnstile em modo `interaction-only`:
 * - Nao renderiza nada se a sessao ja estiver validada no backend (passe 1h).
 * - Usa formato horizontal (`normal`) a partir de 320 px e `compact` abaixo disso.
 * - Fica sem margem/borda enquanto resolve silenciosamente e nunca recarrega sozinho.
 */
export function TurnstileWidget({ className }: { className?: string }) {
  const state = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
  const containerRef = useRef<HTMLElement>(null);
  const [interactive, setInteractive] = useState(false);

  const shouldMount = TURNSTILE_ENABLED && state.required === true;

  useEffect(() => {
    if (!shouldMount) return;
    let cancelled = false;
    let widgetId: string | null = null;

    void loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return;
        widgetId = window.turnstile.render(containerRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          appearance: "interaction-only",
          theme: "light",
          size: window.matchMedia("(min-width: 320px)").matches ? "normal" : "compact",
          "refresh-expired": "manual",
          "refresh-timeout": "manual",
          callback: (token) => {
            if (cancelled) return;
            setInteractive(false);
            updateSnapshot({ token, expired: false });
          },
          "expired-callback": () => {
            if (cancelled) return;
            setInteractive(false);
            updateSnapshot({ token: null, expired: true });
          },
          "error-callback": () => {
            if (cancelled) return;
            setInteractive(false);
            updateSnapshot({ token: null, expired: true });
          },
          "before-interactive-callback": () => {
            if (!cancelled) setInteractive(true);
          },
          "after-interactive-callback": () => {
            if (!cancelled) setInteractive(false);
          },
        });
        activeWidgetId = widgetId;
      })
      .catch(() => {
        if (!cancelled) updateSnapshot({ token: null, expired: true });
      });

    return () => {
      cancelled = true;
      setInteractive(false);
      if (widgetId && window.turnstile) {
        try {
          window.turnstile.remove(widgetId);
        } catch {
          // silencioso
        }
      }
      if (activeWidgetId === widgetId) {
        activeWidgetId = null;
      }
    };
  }, [shouldMount]);

  if (!shouldMount) return null;
  return (
    <section
      ref={containerRef}
      className={className}
      data-interactive={interactive || undefined}
      aria-label="Verificação anti-bot"
    />
  );
}
