import { useChat } from "@ai-sdk/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { getStatus, refreshStatus, subscribeStatus } from "../status";
import { createChatId, type PolvoMessage, type SavedChat } from "./history";
import { messageText } from "./message-text";
import { transport } from "./transport";

// Tempo da cena que acorda o Polvo. A espera maior cobre uma arte que nao carregou.
const WAKE_MS = 4700;
const WAKE_WITHOUT_ART_MS = 7000;

type Options = {
  /** Unico por montagem: identifica a conversa que ainda nao foi salva. */
  mountId: number;
  saved: SavedChat | null;
  enabled?: boolean;
  vpnLocked: boolean;
  onSave: (chatId: string, messages: PolvoMessage[]) => void;
};

/** Uma conversa: mensagens, rascunho, cena de abertura e salvamento. */
export function useChatSession({ mountId, saved, enabled, vpnLocked, onSave }: Options) {
  const [savedId, setSavedId] = useState(saved?.id ?? null);
  const [draft, setDraft] = useState("");
  // Primeira mensagem, guardada enquanto o Polvo acorda.
  const [pending, setPending] = useState("");
  const [sceneLoaded, setSceneLoaded] = useState(false);
  const [take, setTake] = useState(0);
  // So salva depois de uma resposta: abrir uma conversa antiga nao muda a data dela.
  const unsaved = useRef(false);

  // O `id` do useChat fica estavel durante toda a montagem para nunca resetar a conversa ativa.
  const { messages, sendMessage, status, error, stop, regenerate } = useChat<PolvoMessage>({
    id: saved?.id ?? `session-${mountId}`,
    messages: saved?.messages ?? [],
    transport,
  });

  const responding = status === "submitted" || status === "streaming";
  const busy = responding || !!pending;
  const last = messages.at(-1);
  const replying = status === "streaming" && last?.role === "assistant" && messageText(last).trim().length > 0;
  const thinking = responding && !replying;

  function save() {
    if (!savedId || messages.length === 0) return;
    unsaved.current = false;
    onSave(savedId, messages);
  }

  const saveFinished = useEffectEvent(() => {
    if (!unsaved.current) return;
    save();
    void refreshStatus();
  });
  useEffect(() => {
    if (status === "ready") saveFinished();
  }, [status, messages]);

  function deliver(text: string) {
    unsaved.current = true;
    setSavedId(id => id ?? createChatId());
    void sendMessage({ text });
  }

  const wakeUp = useEffectEvent(() => {
    setPending("");
    deliver(pending);
  });
  useEffect(() => {
    if (!pending || !enabled) return;
    const timer = setTimeout(wakeUp, vpnLocked ? 0 : sceneLoaded ? WAKE_MS : WAKE_WITHOUT_ART_MS);
    return () => clearTimeout(timer);
  }, [pending, sceneLoaded, enabled, vpnLocked]);

  function send(text: string) {
    setDraft("");
    const animate = messages.length === 0 && !vpnLocked && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!animate) return deliver(text);
    // Fecha o teclado do celular para a cena aparecer.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setTake(value => value + 1);
    setSceneLoaded(false);
    setPending(text);
  }

  function cancel() {
    if (pending) {
      setDraft(pending);
      setPending("");
    } else {
      void stop();
    }
  }

  // Chat pausado no meio de uma resposta: interrompe e devolve o que nao foi enviado.
  const pause = useEffectEvent(cancel);
  useEffect(() => subscribeStatus(() => {
    if (getStatus().enabled === false) pause();
  }), []);

  useEffect(() => () => { void stop(); }, [stop]);

  return {
    messages, status, error, savedId, draft, setDraft, pending, take, busy, thinking, send, cancel,
    onSceneLoad: pending ? () => setSceneLoaded(true) : undefined,
    retry() {
      unsaved.current = true;
      void regenerate();
    },
    /** Guarda o que ja chegou antes de trocar de conversa no meio de uma resposta. */
    saveBeforeLeaving() {
      if (responding) save();
    },
  };
}
