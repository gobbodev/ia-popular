import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { PaletteCycle } from "../palettes";
import { Icon } from "./art";
import css from "./topbar.module.css";

function ShareScore({ onNotice }: { onNotice: (message: string) => void }) {
  async function share() {
    const text = "Levei o QI do Polvo de 100 a 83 enchendo o contexto! Bora tentar?";
    const url = location.origin + "/chat";
    try {
      if (navigator.share) {
        await navigator.share({ text, url });
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        onNotice("Resultado copiado!");
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) onNotice(`${text} ${url}`);
    }
  }

  return (
    <button type="button" onClick={share} className={css.share} aria-label="Compartilhar resultado">
      <Icon name="share" size={13} />
      Compartilhar
    </button>
  );
}

function ScoreDial({ score, ratio }: { score: number; ratio: number }) {
  return (
    <span className={css.dial}>
      <svg viewBox="0 0 52 38" aria-hidden="true">
        <path d="M4 33 A23 23 0 1 1 48 33" stroke="var(--line)" />
        <path d="M4 33 A23 23 0 1 1 48 33" pathLength="100" stroke="var(--accent)" strokeDasharray={`${100 * (1 - ratio)} 100`} />
        <circle cx="4" cy="33" r="2.6" fill="var(--sun)" />
      </svg>
      <b>{score}</b>
    </span>
  );
}

const NOTICE_MS = 8000;

/** Barra do topo. `children` entra ao lado do botao de nova conversa. */
export function Topbar({ score, ratio, won, canReset, onReset, children }: {
  score: number;
  ratio: number;
  won: boolean;
  canReset: boolean;
  onReset: () => void;
  children: ReactNode;
}) {
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <header className={css.bar} aria-label="Barra do chat">
      <Link className={css.icon} href="/" aria-label="Voltar ao início"><Icon name="back" size={18} /></Link>
      <div className={css.score}>
        <span>QI<span className={css.suffix}> do Polvo</span></span>
        <ScoreDial score={score} ratio={ratio} />
        {won && <ShareScore onNotice={setNotice} />}
      </div>
      <div className={css.actions}>
        {children}
        <PaletteCycle className={`${css.icon} ${css.palette}`} />
        <button type="button" className={css.icon} disabled={!canReset} onClick={onReset}
          aria-label="Nova conversa" title="Nova conversa">
          <Icon name="reset" size={17} />
        </button>
      </div>
      <div className={css.notices} role="status">{notice && <p className={css.notice}>{notice}</p>}</div>
    </header>
  );
}
