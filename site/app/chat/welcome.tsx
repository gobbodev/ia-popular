import type { ReactNode } from "react";
import type { GpuStatus } from "../status";
import { Icon, topics } from "./art";
import css from "./welcome.module.css";

export function Welcome({ choose }: { choose: (text: string) => void }) {
  return (
    <div className={css.welcome}>
      <h2>Puxa um <em>assunto!</em></h2>
      <p className={css.lead}>Escolha uma pergunta ou escreva a sua.</p>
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
      <section className={css.notice}><h2>{title}</h2><p>{children}</p></section>
    </div>
  );
}

function pauseReason(gpuStatus?: GpuStatus) {
  switch (gpuStatus) {
    case "idle": return "A GPU que roda a IA do Polvo está em pausa.";
    case "starting": return "A GPU que roda a IA do Polvo está ligando.";
    case "ready": return "A GPU já está pronta, mas o chat ainda está em pausa.";
    case "error": return "O chat está indisponível. Não foi possível confirmar o estado da GPU.";
    default: return "A GPU da IA pode estar em pausa ou em manutenção.";
  }
}

export function Paused({ gpuStatus }: { gpuStatus?: GpuStatus }) {
  return (
    <Notice title={<>Pausa pro <em>café.</em></>}>
      {pauseReason(gpuStatus)} Volte daqui a pouco pra conversar com o Polvo.
    </Notice>
  );
}

export function QuotaReached({ message }: { message: string }) {
  return <Notice title={<>Cota <em>atingida.</em></>}>{message}</Notice>;
}
