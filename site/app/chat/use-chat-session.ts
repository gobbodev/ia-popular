import { useChat } from "@ai-sdk/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { getStatus, refreshStatus, subscribeStatus } from "../status";
import { createChatId, type PolvoMessage, type QueueUpdate, type SavedChat } from "./history";
import { messageText } from "./message-text";
import { BUSY_MESSAGE, ChatBusy, ChatNotice, transport } from "./transport";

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
  const [gpuWake, setGpuWake] = useState<"playing" | "awake" | null>(null);
  const waking = gpuWake === "playing" || !!pending;
  const [sceneLoaded, setSceneLoaded] = useState(false);
  const [take, setTake] = useState(0);
  const [queue, setQueue] = useState<QueueUpdate | null>(null);
  // Aviso de fila cheia. Fica ate a proxima mensagem.
  const [notice, setNotice] = useState<string | null>(null);
  const refusal = useRef<string | null>(null);
  // So salva depois de uma resposta: abrir uma conversa antiga nao muda a data dela.
  const unsaved = useRef(false);

  // O `id` do useChat fica estavel durante toda a montagem para nunca resetar a conversa ativa.
  const { messages, setMessages, sendMessage, status, error, clearError, stop, regenerate } = useChat<PolvoMessage>({
    id: saved?.id ?? `session-${mountId}`,
    messages: saved?.messages ?? [],
    transport,
    onData(part) {
      if (part.type !== "data-queue") return;
      setQueue(part.data);
      if (part.data.state === "expired") refusal.current = BUSY_MESSAGE;
    },
    onError(cause) {
      if (cause instanceof ChatBusy) refusal.current = cause.message;
    },
    onFinish({ messages: current }) {
      if (!refusal.current) return;
      setNotice(refusal.current);
      refusal.current = null;
      // O texto volta para o campo. Se ja tem outro la, a mensagem fica na conversa, com "Tentar de novo".
      const refused = current.at(-1);
      if (!refused || draft.trim()) return;
      unsaved.current = false;
      setDraft(messageText(refused));
      setMessages(current.slice(0, -1));
      clearError();
    },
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
    setQueue(null);
    setSavedId(id => id ?? createChatId());
    void sendMessage({ text });
  }

  function canAnimate() {
    return !vpnLocked && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function startScene() {
    setTake(value => value + 1);
    setSceneLoaded(false);
  }

  // Uma mensagem durante a cena da GPU usa o tempo restante, sem reiniciar o vídeo.
  const wakeUp = useEffectEvent(() => {
    if (gpuWake === "playing") setGpuWake("awake");
    if (pending) {
      setPending("");
      deliver(pending);
    }
  });
  useEffect(() => {
    if (!waking || !enabled) return;
    const timer = setTimeout(wakeUp, vpnLocked ? 0 : sceneLoaded ? WAKE_MS : WAKE_WITHOUT_ART_MS);
    return () => clearTimeout(timer);
  }, [waking, sceneLoaded, enabled, vpnLocked]);

  function send(text: string) {
    setDraft("");
    setNotice(null);
    if (!waking) {
      if (messages.length || gpuWake === "awake" || getStatus().gpuStatus !== "ready" || !canAnimate()) {
        return deliver(text);
      }
      startScene();
    }
    // Fecha o teclado do celular para a cena aparecer.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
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

  const pause = useEffectEvent(() => {
    setGpuWake(null);
    cancel();
  });
  const wakeAfterStartup = useEffectEvent(() => {
    if (!canAnimate()) return setGpuWake("awake");
    startScene();
    setGpuWake("playing");
  });

  useEffect(() => {
    // Entrar com a GPU já pronta mantém a cena no primeiro envio.
    let waitingForGpu = false;
    function syncGpu() {
      const { enabled, gpuStatus } = getStatus();
      if (enabled === false) pause();
      if (gpuStatus === "starting" || gpuStatus === "idle" || gpuStatus === "stopping") {
        waitingForGpu = true;
      } else if (waitingForGpu && gpuStatus === "ready" && enabled) {
        waitingForGpu = false;
        wakeAfterStartup();
      }
    }
    const unsubscribe = subscribeStatus(syncGpu);
    syncGpu();
    return unsubscribe;
  }, []);

  useEffect(() => () => { void stop(); }, [stop]);

  return {
    messages, status, savedId, draft, setDraft, pending, take, busy, thinking, send, cancel, notice,
    /** Quantas pessoas estao na frente, ou null fora da fila. */
    ahead: responding && queue?.state === "waiting" ? queue.ahead : null,
    failure: error && (notice ?? (error instanceof ChatNotice ? error.message : "A resposta não chegou.")),
    waking, awake: gpuWake === "awake",
    onSceneLoad: waking ? () => setSceneLoaded(true) : undefined,
    retry() {
      unsaved.current = true;
      setQueue(null);
      setNotice(null);
      void regenerate();
    },
    /** Guarda o que ja chegou antes de trocar de conversa no meio de uma resposta. */
    saveBeforeLeaving() {
      if (responding) save();
    },
  };
}
