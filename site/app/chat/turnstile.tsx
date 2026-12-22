"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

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
      callback?: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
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

let currentToken: string | null = null;
let activeWidgetId: string | null = null;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function setToken(next: string | null) {
  if (currentToken === next) return;
  currentToken = next;
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getTurnstileToken(): string | null {
  return currentToken;
}

export function resetTurnstile(): void {
  setToken(null);
  if (typeof window !== "undefined" && window.turnstile && activeWidgetId) {
    try {
      window.turnstile.reset(activeWidgetId);
    } catch {
      // Widget pode ter sido desmontado entre navegacoes.
    }
  }
}

export function useTurnstileReady(): boolean {
  const token = useSyncExternalStore(
    subscribe,
    () => currentToken,
    () => null,
  );
  return !TURNSTILE_ENABLED || Boolean(token);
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
 * Widget Cloudflare Turnstile em modo `interaction-only` (invisivel para humanos comuns;
 * so aparece se a Cloudflare exigir interacao). Quando `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
 * nao esta definido (dev local), nao carrega nada nem renderiza DOM extra.
 */
export function TurnstileWidget({ className }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!TURNSTILE_ENABLED) return;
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
          callback: (token) => setToken(token),
          "expired-callback": () => setToken(null),
          "error-callback": () => setToken(null),
        });
        activeWidgetId = widgetId;
      })
      .catch(() => {
        if (!cancelled) setToken(null);
      });

    return () => {
      cancelled = true;
      if (widgetId && window.turnstile) {
        try {
          window.turnstile.remove(widgetId);
        } catch {
          // silencioso
        }
      }
      if (activeWidgetId === widgetId) {
        activeWidgetId = null;
        setToken(null);
      }
    };
  }, []);

  if (!TURNSTILE_ENABLED) return null;
  return <div ref={containerRef} className={className} />;
}
