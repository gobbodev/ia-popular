import { createContext, use, useId, useRef, type ComponentProps, type ReactNode } from "react";
import { Icon } from "./art";
import css from "./sheet.module.css";

const CloseSheet = createContext<() => void>(() => {});

/** Fecha a janela em que o componente esta. */
export const useCloseSheet = () => use(CloseSheet);

/** Janela modal com o botao que a abre. No celular, sobe do rodape. */
export function Sheet({ button, title, children }: {
  button: ComponentProps<"button">;
  title: ReactNode;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const close = () => dialog.current?.close();

  return (
    <>
      <button type="button" aria-haspopup="dialog" {...button} onClick={() => dialog.current?.showModal()} />
      <dialog ref={dialog} className={css.sheet} aria-labelledby={titleId}
        onClick={event => { if (event.target === event.currentTarget) close(); }}>
        <section>
          <header>
            <h2 id={titleId}>{title}</h2>
            <button type="button" aria-label="Fechar" className={css.close} onClick={close}>
              <Icon name="close" />
            </button>
          </header>
          <CloseSheet value={close}>{children}</CloseSheet>
        </section>
      </dialog>
    </>
  );
}
