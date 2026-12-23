import Image from "next/image";
import css from "./model-picker.module.css";
import { Sheet, useCloseSheet } from "./sheet";

export function ModelPicker({ version }: { version?: string }) {
  return (
    <Sheet title={<>Escolha o <em>modelo</em></>}
      button={{ className: css.trigger, "aria-label": "Selecionar modelo", children: "+" }}>
      <Models version={version} />
    </Sheet>
  );
}

function Models({ version }: { version?: string }) {
  const close = useCloseSheet();
  return (
    <>
      <button type="button" className={css.choice} aria-pressed="true" onClick={close}>
        <span className={css.icon}><Image src="/grilo.svg" width={32} height={32} alt="" unoptimized /></span>
        <span className={css.name}><strong>Grilo {version && <small>{version}</small>}</strong>Selecionado</span>
        <b className={css.check} aria-hidden="true">✓</b>
      </button>
      <button type="button" disabled className={css.choice}>
        <span className={css.icon}>
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M10 2 13 9 20 12 13 15 10 22 7 15 0 12 7 9Z M20 0 21 4 25 5 21 6 20 10 19 6 15 5 19 4Z"/></svg>
        </span>
        <span className={css.name}><strong>Escorpião</strong>Mais potente</span>
        <b className={css.tag}>Em breve</b>
      </button>
    </>
  );
}
