import { useEffect, useRef, useState } from "react";
import { Icon } from "./art";
import { MAX_SAVED_CHATS, type SavedChat } from "./history";
import css from "./saved-chats.module.css";
import { Sheet, useCloseSheet } from "./sheet";

type Props = {
  chats: SavedChat[];
  activeId: string | null;
  onSelect: (chat: SavedChat) => void;
  onDelete: (chatId: string) => void;
  onNew: () => void;
};

export function SavedChats(props: Props) {
  const count = props.chats.length;
  return (
    <Sheet title={<>Seus <em>chats</em></>}
      button={{
        className: css.trigger,
        "aria-label": "Chats salvos",
        title: `Chats salvos (${count}/${MAX_SAVED_CHATS})`,
        children: <><Icon name="chat" size={16} />{count > 0 && <em className={css.count}>{count}</em>}</>,
      }}>
      <ChatList {...props} />
    </Sheet>
  );
}

function ChatList({ chats, activeId, onSelect, onDelete, onNew }: Props) {
  const close = useCloseSheet();
  const [asking, setAsking] = useState<string | null>(null);
  return (
    <>
      <p className={css.hint}>Salvos apenas neste navegador · limite de {MAX_SAVED_CHATS} conversas.</p>
      <button type="button" className={css.new} onClick={() => { onNew(); close(); }}>+ Nova conversa</button>
      {chats.length === 0 ? (
        <p className={css.empty}>Nenhuma conversa salva ainda.</p>
      ) : (
        <ul className={css.list}>
          {chats.map(chat => (
            <li key={chat.id} data-active={chat.id === activeId || undefined}>
              {asking === chat.id ? (
                <ConfirmDelete title={chat.title} onCancel={() => setAsking(null)} onConfirm={() => onDelete(chat.id)} />
              ) : (
                <>
                  <button type="button" className={css.open} onClick={() => { onSelect(chat); close(); }}>
                    <strong>{chat.title}</strong>
                    <small>{chat.messages.length} msgs</small>
                  </button>
                  <button type="button" className={css.delete} aria-label={`Apagar chat ${chat.title}`}
                    title="Apagar conversa" onClick={() => setAsking(chat.id)}>×</button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Apagar e definitivo: a conversa so existe neste navegador. */
function ConfirmDelete({ title, onCancel, onConfirm }: { title: string; onCancel: () => void; onConfirm: () => void }) {
  const cancel = useRef<HTMLButtonElement>(null);
  // O botao clicado some; sem isto, quem usa teclado perderia o lugar.
  useEffect(() => cancel.current?.focus(), []);
  return (
    <>
      <span className={css.question}>Apagar de vez?</span>
      <span className={css.answers} role="group" aria-label={`Apagar chat ${title}?`}>
        <button ref={cancel} type="button" onClick={onCancel}>Cancelar</button>
        <button type="button" onClick={onConfirm}>Apagar</button>
      </span>
    </>
  );
}
