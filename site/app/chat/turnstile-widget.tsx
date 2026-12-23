import { useEffect, useRef, useState } from "react";
import { setActiveWidget, TURNSTILE_ENABLED, TURNSTILE_SITE_KEY, updateTurnstile, useTurnstile } from "./turnstile";

const SCRIPT_ID = "cf-turnstile-script";
const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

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
  const state = useTurnstile();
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
            updateTurnstile({ token, expired: false });
          },
          "expired-callback": () => {
            if (cancelled) return;
            setInteractive(false);
            updateTurnstile({ token: null, expired: true });
          },
          "error-callback": () => {
            if (cancelled) return;
            setInteractive(false);
            updateTurnstile({ token: null, expired: true });
          },
          "before-interactive-callback": () => {
            if (!cancelled) setInteractive(true);
          },
          "after-interactive-callback": () => {
            if (!cancelled) setInteractive(false);
          },
        });
        setActiveWidget(widgetId);
      })
      .catch(() => {
        if (!cancelled) updateTurnstile({ token: null, expired: true });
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
      setActiveWidget(null);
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
