import type { ReactNode } from "react";
import type { ChatStatus } from "../status";
import { Icon } from "./art";
import css from "./composer.module.css";
import { ModelPicker } from "./model-picker";
import { refreshTurnstileIfExpired, useTurnstileReady } from "./turnstile";
import { TurnstileWidget } from "./turnstile-widget";

// Perto do limite, o contador de tokens da lugar ao de caracteres.
const WARN_CHARS = 90;
const count = (value?: number) => value?.toLocaleString("pt-BR") ?? "—";

function placeholder({ enabled, quotaMessage }: ChatStatus) {
  if (enabled === false) return "Chat em pausa";
  return quotaMessage ? "Cota de tokens atingida" : "Escreva pro Polvo…";
}

/** Campo de escrita. `waking`: a mensagem ja saiu daqui e espera o Polvo acordar. */
export function Composer({ status, draft, busy, waking, onDraft, onSend, onCancel, children }: {
  status: ChatStatus;
  draft: string;
  busy: boolean;
  waking: boolean;
  onDraft: (text: string) => void;
  onSend: (text: string) => void;
  onCancel: () => void;
  children: ReactNode;
}) {
  const verified = useTurnstileReady();
  const closed = !status.enabled || Boolean(status.quotaMessage);
  const remaining = status.maxMessageChars - draft.length;
  const submit = () => { if (verified) onSend(draft); };

  return (
    <form className={css.composer} onSubmit={event => { event.preventDefault(); submit(); }}>
      <div className={css.row}>
        <ModelPicker version={status.version} />
        <textarea name="mensagem" autoComplete="off" aria-label="Mensagem para o Polvo" rows={1} maxLength={status.maxMessageChars}
          value={draft} placeholder={placeholder(status)} disabled={closed} readOnly={waking}
          onFocus={refreshTurnstileIfExpired}
          onChange={event => { refreshTurnstileIfExpired(); onDraft(event.target.value); }}
          onKeyDown={event => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            submit();
          }} />
        {busy ? (
          <button key="stop" type="button" className={css.action} onClick={onCancel} aria-label="Interromper"><Icon name="stop" /></button>
        ) : (
          <button key="send" type="submit" className={css.action} disabled={closed || !verified || !draft.trim()} aria-label="Enviar mensagem">
            <Icon name="send" size={23} />
          </button>
        )}
      </div>
      <TurnstileWidget className={css.turnstile} />
      <aside className={css.context}>
        <svg aria-hidden="true" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" fill="none"><path d="M2 6L10 2L18 6L10 10Z M2 10L10 14L18 10 M2 14L10 18L18 14"/></svg>
        {remaining < WARN_CHARS ? `${remaining} caracteres restantes` : children}
      </aside>
    </form>
  );
}

/** Quanto da memoria do modelo a conversa ja usa. */
export function ContextUsage({ used, limit, reducedTo }: { used?: number; limit?: number; reducedTo?: number }) {
  return (
    <>
      <span>
        {used === undefined && !limit ? "Aguardando dados" : <><b>{count(used)}{limit ? ` / ${count(limit)}` : ""}</b> tokens</>}
      </span>
      {reducedTo && <em className={css.quota}>{`Cota reduzida para ${count(reducedTo)} tokens`}</em>}
    </>
  );
}
