import type { ReactNode } from "react";
import type { GpuStatus } from "../status";
import { Icon, topics } from "./art";
import css from "./welcome.module.css";

export function Welcome({ notice, choose }: { notice: string | null; choose: (text: string) => void }) {
  return (
    <div className={css.welcome}>
      <h2>Puxa um <em>assunto!</em></h2>
      {notice
        ? <p className={css.refused} role="alert">{notice}</p>
        : <p className={css.lead}>Escolha uma pergunta ou escreva a sua.</p>}
      <div className={css.topics}>
        {topics.map(({ title, art }) => (
          <button key={title} type="button" onClick={() => choose(title)}>
            <svg aria-hidden="true" width="32" height="32" viewBox="0 0 36 36" stroke="#172b25"
              strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" fill="none">{art}</svg>
            {title}
            <Icon name="prompt" size={17} />
          </button>
        ))}
      </div>
    </div>
  );
}

function Notice({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className={css.welcome} role="status">
      <section className={css.notice}><h2>{title}</h2>{children}</section>
    </div>
  );
}

function pauseReason(gpuStatus?: GpuStatus) {
  switch (gpuStatus) {
    case "idle": return "A GPU que roda a IA do Polvo está em pausa.";
    case "starting": return "A GPU que roda a IA do Polvo está ligando.";
    case "stopping": return "O Polvo acabou de deitar para descansar.";
    case "ready": return "A GPU já está pronta, mas o chat ainda está em pausa.";
    case "error": return "O chat está indisponível. Não foi possível confirmar o estado da GPU.";
    default: return "A GPU da IA pode estar em pausa ou em manutenção.";
  }
}

export function Paused({
  gpuStatus,
  restingMessage,
  canWake = false,
  waking = false,
  wakeReady = true,
  wakeError = null,
  onWake,
}: {
  gpuStatus?: GpuStatus;
  restingMessage?: string;
  canWake?: boolean;
  waking?: boolean;
  wakeReady?: boolean;
  wakeError?: string | null;
  onWake?: () => void;
}) {
  const showWakeButton = Boolean(
    canWake && onWake && (gpuStatus === "idle" || gpuStatus === "error"),
  );
  const title =
    gpuStatus === "starting" ? (
      <>Acordando o <em>Polvo…</em></>
    ) : (
      <>Pausa pro <em>café.</em></>
    );

  const description =
    gpuStatus === "starting"
      ? `${pauseReason(gpuStatus)} Leva cerca de 1 a 2 minutos e o chat libera sozinho.`
      : gpuStatus === "stopping"
        ? `${pauseReason(gpuStatus)} Aguarde um instante antes de acordá-lo novamente.`
        : !canWake && restingMessage && gpuStatus === "idle"
          ? `${pauseReason(gpuStatus)} ${restingMessage}`
          : `${pauseReason(gpuStatus)} Volte daqui a pouco pra conversar com o Polvo.`;

  return (
    <Notice title={title}>
      <p>{description}</p>
      {showWakeButton ? (
        <>
          <button
            type="button"
            className={css.wakeButton}
            disabled={waking || !wakeReady}
            onClick={onWake}
          >
            {waking
              ? "Acordando…"
              : gpuStatus === "error"
                ? "Tentar acordar de novo"
                : "Acordar o Polvo"}
          </button>
          <p className={css.wakeHint}>
            {wakeReady
              ? "Leva cerca de 1 a 2 minutos para a GPU subir."
              : "Aguardando verificação anti-bot…"}
          </p>
        </>
      ) : null}
      {wakeError ? <p className={css.wakeError} role="alert">{wakeError}</p> : null}
    </Notice>
  );
}

export function QuotaReached({ message }: { message: string }) {
  return <Notice title={<>Cota <em>atingida.</em></>}><p>{message}</p></Notice>;
}
