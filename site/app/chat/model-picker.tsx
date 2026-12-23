import Image from "next/image";
import { Icon } from "./art";
import css from "./model-picker.module.css";
import { Sheet, useCloseSheet } from "./sheet";

export function ModelPicker({ version }: { version?: string }) {
  return (
    <Sheet title={<>Escolha o <em>modelo</em></>}
      button={{ className: css.trigger, "aria-label": "Selecionar modelo", children: <Icon name="plus" size={22} /> }}>
      <Models version={version} />
    </Sheet>
  );
}

function Models({ version }: { version?: string }) {
  const close = useCloseSheet();
  return (
    <>
      <button type="button" className={css.choice} aria-pressed="true" onClick={close}>
        <span className={css.icon}><Image src="/grilo.svg" width={36} height={36} alt="" unoptimized /></span>
        <span className={css.name}><strong>Grilo {version && <small>{version}</small>}</strong>Selecionado</span>
        <b className={css.check} aria-hidden="true">✓</b>
      </button>
      <button type="button" disabled className={css.choice}>
        <span className={css.icon}><Image src="/escorpiao.png" width={36} height={36} alt="" unoptimized /></span>
        <span className={css.name}><strong>Escorpião</strong>Mais potente</span>
        <b className={css.tag}>Em breve</b>
      </button>
    </>
  );
}
