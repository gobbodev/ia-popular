import { useId, useState } from "react";
import css from "./thought.module.css";

/** Raciocinio do modelo: aberto enquanto ele pensa, fechado quando a resposta comeca. */
export function Thought({ text, thinking }: { text: string; thinking: boolean }) {
  // A escolha do visitante vale so para a fase em que foi feita.
  const [choice, setChoice] = useState<{ thinking: boolean; open: boolean } | null>(null);
  const open = choice?.thinking === thinking ? choice.open : thinking;
  const bodyId = useId();

  if (!text && !thinking) return null;

  const expanded = open && Boolean(text);

  return (
    <div className={css.thought} data-thinking={thinking || undefined}>
      <button
        type="button"
        className={css.toggle}
        aria-expanded={expanded}
        aria-controls={bodyId}
        disabled={!text}
        onClick={() => setChoice({ thinking, open: !open })}
      >
        <svg aria-hidden="true" className={css.icon} viewBox="0 0 24 24" fill="currentColor">
          <path d="M8 17a5 5 0 0 1-2.6-9.3A6.2 6.2 0 0 1 17 6a5.3 5.3 0 0 1 .5 10.5A6.5 6.5 0 0 1 8 17Z"
            fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
          <circle cx="5.5" cy="19.5" r="1.4" />
          <circle cx="2.5" cy="22" r=".9" />
          <g>
            <circle cx="8" cy="10.8" r="1.1" />
            <circle cx="12" cy="10.8" r="1.1" />
            <circle cx="16" cy="10.8" r="1.1" />
          </g>
        </svg>
        {!text ? "Pensando…" : expanded ? "Ocultar pensamento" : "Ver pensamento"}
        {text && (
          <svg aria-hidden="true" className={css.chevron} viewBox="0 0 20 20" fill="none">
            <path d="m5 8 5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
      <div className={css.body} id={bodyId} data-open={expanded || undefined} inert={!expanded}>
        <div>
          <div className={css.content}>{text}</div>
        </div>
      </div>
    </div>
  );
}
