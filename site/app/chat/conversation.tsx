"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import Link from "next/link";
import { useCallback, useEffect, useEffectEvent, useId, useRef, useState, useSyncExternalStore } from "react";
import AdSlot from "../ad-slot";

import { BrandLogo, Promenade } from "../home-art";
import { MascotArt, type GpuStatus, type Pose } from "../mascot";
import { PaletteCycle, Palettes, usePalette } from "../palettes";
import {
  getTurnstileToken,
  markTurnstileVerified,
  refreshTurnstileIfExpired,
  requireTurnstileReverify,
  syncTurnstileRequired,
  TURNSTILE_ENABLED,
  TurnstileWidget,
  useTurnstileReady,
} from "./turnstile";
import { markTaxado, useTaxado } from "../taxado";
import { computeOctopusIq } from "../score";
import { Icon, topics } from "./art";
import { splitPolvoBubbles } from "./bubbles";
import css from "./chat.module.css";
import {
  createChatId,
  getSavedChatsServerSnapshot,
  getSavedChatsSnapshot,
  MAX_SAVED_CHATS,
  removeSavedChat,
  subscribeSavedChats,
  upsertSavedChat,
  type ChatMetrics,
  type PolvoMessage,
  type SavedChat,
} from "./history";

const CHAT_API_PATH = "/api/chat";
const STATUS_API_PATH = "/api/status";

function plain(message: UIMessage) {
  return message.parts.map(part => part.type === "text" ? part.text : "").join("");
}

function reasoning(message: UIMessage) {
  return message.parts.map(part => part.type === "reasoning" ? part.text : "").join("").trim();
}

function Thought({ text, thinking }: { text: string; thinking: boolean }) {
  const [open, setOpen] = useState(thinking);
  const wasThinking = useRef(thinking);
  const bodyId = useId();

  useEffect(() => {
    if (wasThinking.current && !thinking) {
      setOpen(false);
    }
    wasThinking.current = thinking;
  }, [thinking]);

  if (!text && !thinking) return null;

  const expanded = open && Boolean(text);

  return (
    <div className={css.thought} data-thinking={thinking || undefined}>
      <button
        type="button"
        className={css.thoughtToggle}
        aria-expanded={expanded}
        aria-controls={bodyId}
        disabled={!text}
        onClick={() => setOpen(value => !value)}
      >
        <svg aria-hidden="true" className={css.thoughtIcon} viewBox="0 0 24 24" fill="currentColor">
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
          <svg aria-hidden="true" className={css.thoughtChevron} viewBox="0 0 20 20" fill="none">
            <path d="m5 8 5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
      <div className={css.thoughtBody} id={bodyId} data-open={expanded || undefined} inert={!expanded}>
        <div>
          <div className={css.thoughtContent}>{text}</div>
        </div>
      </div>
    </div>
  );
}

type Metrics = ChatMetrics;
type Message = PolvoMessage;

function Telemetry({ metrics }: { metrics?: Metrics }) {
  if (!metrics) return null;
  const { tokensPerSecond, ttftMs } = metrics;
  const values = [];
  if (typeof tokensPerSecond === "number" && Number.isFinite(tokensPerSecond) && tokensPerSecond >= 0) {
    values.push(tokensPerSecond.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " tok/s");
  }
  if (typeof ttftMs === "number" && Number.isFinite(ttftMs) && ttftMs >= 0) {
    values.push("TTFT " + Math.round(ttftMs) + " ms");
  }
  return values.length ? <small className={css.telemetry} title="Tokens por segundo e tempo até o primeiro token">{values.join(" · ")}</small> : null;
}

class RateLimit extends Error {}

const PAGE_LOADED_AT = Date.now();
let incognitoHintCache: boolean | null = null;

async function detectIncognitoHint(): Promise<boolean> {
  if (incognitoHintCache !== null) return incognitoHintCache;
  try {
    if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      // Em Chromium, abas anonimas costumam expor cota bem menor (< 1.5 GB) que abas normais.
      incognitoHintCache = typeof est.quota === "number" && est.quota > 0 && est.quota < 1_500_000_000;
      return incognitoHintCache;
    }
  } catch {
    // silencioso
  }
  incognitoHintCache = false;
  return false;
}

const transport = new DefaultChatTransport<Message>({
  api: CHAT_API_PATH,
  async fetch(url, options) {
    const headers = new Headers(options?.headers);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) headers.set("x-polvo-tz", tz);
    } catch {
      // silencioso
    }
    if (typeof navigator !== "undefined" && navigator.webdriver === true) {
      headers.set("x-polvo-webdriver", "1");
    }
    if (await detectIncognitoHint()) {
      headers.set("x-polvo-incognito", "1");
    }
    headers.set("x-polvo-page-age-ms", String(Math.max(0, Date.now() - PAGE_LOADED_AT)));
    const turnstileToken = TURNSTILE_ENABLED ? getTurnstileToken() : null;
    if (turnstileToken) {
      headers.set("x-turnstile-token", turnstileToken);
    }

    const response = await fetch(url, { ...options, headers });
    if (response.ok && TURNSTILE_ENABLED) {
      markTurnstileVerified();
    }
    if (response.status === 400 || response.status === 403) {
      let errBody: { code?: string; message?: string } | null = null;
      try {
        errBody = await response.clone().json();
      } catch {
        errBody = null;
      }
      if (errBody?.code === "CAPTCHA_MISSING" || errBody?.code === "CAPTCHA_FAILED") {
        requireTurnstileReverify();
        throw new RateLimit("Verificação anti-bot expirou. Aguarde um instante e tente de novo.");
      }
    }
    if (response.status === 429) {
      let errBody: { code?: string; message?: string; details?: { vpnDetected?: boolean } } | null = null;
      try {
        errBody = await response.clone().json();
      } catch {
        errBody = null;
      }
      if (errBody?.code === "VPN_TOKEN_QUOTA_EXCEEDED" || errBody?.details?.vpnDetected === true) {
        markTaxado();
      }
      if (errBody?.code === "VPN_TOKEN_QUOTA_EXCEEDED" || errBody?.code === "TOKEN_QUOTA_EXCEEDED" || errBody?.code === "DAILY_MESSAGE_LIMIT") {
        window.dispatchEvent(
          new CustomEvent("polvo:quota-exceeded", {
            detail: errBody.message || "Você atingiu sua cota de tokens. Tente novamente mais tarde.",
          }),
        );
      }
      if (errBody?.message) {
        throw new RateLimit(errBody.message);
      }
      const delay = Number(response.headers.get("Retry-After"));
      const wait = delay > 0 && Number.isFinite(delay) ? "em " + Math.ceil(delay) + " s" : "daqui a pouco";
      throw new RateLimit("Opa, muita mensagem de uma vez! Tente de novo " + wait + ".");
    }
    if (response.status === 413) {
      throw new RateLimit("Essa conversa ficou grande demais pra mim. Começa uma nova!");
    }
    if (response.status === 503) window.dispatchEvent(new Event("polvo:refresh-status"));
    return response;
  },
  prepareSendMessagesRequest({ messages, id }) {
    const cleaned = messages
      .map(m => ({ role: m.role, content: plain(m).trim() }))
      .filter(m => m.content.length > 0);
    return { body: { id, messages: cleaned } };
  },
});

const followUps = [
  { label: "A tatuagem", text: "Qual é a história dessa tatuagem de palhaço?", match: /tatuagem|palhaço/i },
  { label: "Uma piada", text: "Me conta uma piada!", match: /piada|samba/i },
  { label: "Oito braços", text: "Como é ter oito braços?", match: /braços|tentáculo/i },
  { label: "O placar", text: "Como funciona o QI do Polvo?", match: /qi|pontos/i },
];

const statusText = {
  taxado: "Taxado",
  dormindo: "Tirando uma soneca",
  acordando: "Acordando o Polvo…",
  pensando: "Pensando…",
  falando: "Respondendo…",
  parado: "De olho no papo",
  movimento: "Meta atingida!",
};

function ShareScoreButton({ onNotice, compact }: { onNotice: (msg: string) => void; compact?: boolean }) {
  async function share() {
    const text = "Levei o QI do Polvo de 100 a 83 enchendo o contexto! Bora tentar?";
    const url = location.origin + "/chat";
    try {
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(text + " " + url);
        onNotice("Resultado copiado!");
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) onNotice(text + " " + url);
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      className={compact ? css.mobileShare : undefined}
      aria-label="Compartilhar resultado"
    >
      <Icon name="share" size={compact ? 13 : 16} />
      {compact ? "Compartilhar" : " Compartilhar"}
    </button>
  );
}

function pauseMessage(gpuStatus?: GpuStatus) {
  switch (gpuStatus) {
    case "idle": return "A GPU que roda a IA do Polvo está em pausa.";
    case "starting": return "A GPU que roda a IA do Polvo está ligando.";
    case "ready": return "A GPU já está pronta, mas o chat ainda está em pausa.";
    case "error": return "O chat está indisponível. Não foi possível confirmar o estado da GPU.";
    default: return "A GPU da IA pode estar em pausa ou em manutenção.";
  }
}

function Welcome({ choose }: { choose: (text: string) => void }) {
  return (
    <div className={css.welcome}>



      <h2>Puxa um <em>assunto!</em></h2>
      <p>Escolha uma pergunta ou escreva a sua.</p>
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

function ModelPicker({ version }: { version?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className={css.plus} aria-label="Selecionar modelo" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>+</button>
    <dialog ref={dialog} className={css.models} aria-labelledby="model-title" onClick={event => {
      if (event.target === event.currentTarget) dialog.current?.close();
    }}>
      <section>
        <h2 id="model-title">Escolha o <em>modelo</em></h2>
        <button type="button" aria-label="Fechar" className={css.close} onClick={() => dialog.current?.close()}>×</button>
        <button type="button" className={css.choice} aria-pressed="true" onClick={() => dialog.current?.close()}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M14 1 3 14h7l-1 9 12-14h-8Z"/></svg>
          <span><strong>Grilo {version && <small>{version}</small>}</strong>Selecionado</span><b aria-hidden="true">✓</b>
        </button>
        <button type="button" disabled className={css.choice}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M10 2 13 9 20 12 13 15 10 22 7 15 0 12 7 9Z M20 0 21 4 25 5 21 6 20 10 19 6 15 5 19 4Z"/></svg>
          <span><strong>Escorpião</strong>Mais potente</span><b>Em breve</b></button>
      </section>
    </dialog>
  </>;
}

function ChatsDrawer({
  chats,
  activeId,
  onSelect,
  onDelete,
  onNewChat,
  compact,
}: {
  chats: SavedChat[];
  activeId: string;
  onSelect: (chat: SavedChat) => void;
  onDelete: (chatId: string) => void;
  onNewChat: () => void;
  compact?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className={compact ? css.mobileChats : css.chatsBtn}
        aria-label="Chats salvos"
        aria-haspopup="dialog"
        title={`Chats salvos (${chats.length}/${MAX_SAVED_CHATS})`}
        onClick={() => dialog.current?.showModal()}
      >
        <Icon name="chat" size={compact ? 16 : 16} />
        {!compact && <span>Chats</span>}
        {chats.length > 0 && <em>{chats.length}</em>}
      </button>
      <dialog
        ref={dialog}
        className={`${css.models} ${css.chatsModal}`}
        aria-labelledby="chats-title"
        onClick={event => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <section>
          <h2 id="chats-title">Seus <em>chats</em></h2>
          <button type="button" aria-label="Fechar" className={css.close} onClick={() => dialog.current?.close()}>×</button>
          <p className={css.chatsHint}>Salvos apenas neste navegador · limite de {MAX_SAVED_CHATS} conversas.</p>
          <button
            type="button"
            className={css.newChatRow}
            onClick={() => {
              onNewChat();
              dialog.current?.close();
            }}
          >
            + Nova conversa
          </button>
          {chats.length === 0 ? (
            <p className={css.chatsEmpty}>Nenhuma conversa salva ainda.</p>
          ) : (
            <ul className={css.chatsList}>
              {chats.map(chat => (
                <li key={chat.id} data-active={chat.id === activeId || undefined}>
                  <button
                    type="button"
                    className={css.chatOpen}
                    onClick={() => {
                      onSelect(chat);
                      dialog.current?.close();
                    }}
                  >
                    <strong>{chat.title}</strong>
                    <small>{chat.messages.length} msgs</small>
                  </button>
                  <button
                    type="button"
                    className={css.chatDelete}
                    aria-label={`Apagar chat ${chat.title}`}
                    title="Apagar conversa"
                    onClick={() => onDelete(chat.id)}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </dialog>
    </>
  );
}

function Session({
  chatId,
  initialMessages,
  savedChats,
  onMessagesSaved,
  onSelectChat,
  onDeleteChat,
  reset,
  session,
}: {
  chatId: string | null;
  initialMessages: Message[];
  savedChats: SavedChat[];
  onMessagesSaved: (chatId: string, messages: Message[]) => void;
  onSelectChat: (chat: SavedChat) => void;
  onDeleteChat: (chatId: string) => void;
  reset: () => void;
  session: number;
}) {
  const [enabled, setEnabled] = useState<boolean>();
  const [gpuStatus, setGpuStatus] = useState<GpuStatus>();
  const [preview, setPreview] = useState(false);
  const vpnLocked = useTaxado();
  const turnstileReady = useTurnstileReady();
  const [quotaMessage, setQuotaMessage] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [version, setVersion] = useState<string>();
  const [limit, setLimit] = useState<number>();
  const storageIdRef = useRef<string | null>(chatId);
  const [activeSavedId, setActiveSavedId] = useState<string>(chatId ?? "");
  const queued = useRef(false);
  const [take, setTake] = useState(0);
  const [sceneLoaded, setSceneLoaded] = useState(false);
  const [pending, setPending] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [mobileShareNotice, setMobileShareNotice] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const field = useRef<HTMLTextAreaElement>(null);
  // Mantem o `id` do useChat estavel durante toda a vida desta montagem para nunca resetar o chat ativo.
  const { messages, sendMessage, status, error, stop, regenerate } = useChat<Message>({
    id: chatId ?? `session-${session}`,
    messages: initialMessages,
    transport,
  });

  const busy = status === "submitted" || status === "streaming" || !!pending;
  const empty = messages.length === 0 && !pending;
  const lastMsg = messages[messages.length - 1];
  const streamingAssistant = status === "streaming" && lastMsg?.role === "assistant" ? lastMsg : undefined;
  const hasVisibleReply = streamingAssistant ? plain(streamingAssistant).trim().length > 0 : false;
  const isThinking = status === "submitted" || (status === "streaming" && !hasVisibleReply);
  const last = messages.findLast(m => m.role === "assistant")?.metadata;
  const prompt = last?.promptTokens, completion = last?.completionTokens;
  const used = typeof prompt === "number" && Number.isSafeInteger(prompt) && prompt >= 0 &&
    typeof completion === "number" && Number.isSafeInteger(completion) && completion >= 0
    ? prompt + completion : undefined;
  const { score, ratio } = computeOctopusIq(used, vpnLocked);
  const count = (n?: number) => n?.toLocaleString("pt-BR") ?? "—";
  const suggestions = enabled && preview && !empty && status === "ready" && !pending && score > 83
    ? followUps.filter(topic => !messages.some(m => topic.match.test(plain(m)))).slice(0, 2)
    : [];
  const pose: Pose = vpnLocked ? "taxado" : enabled === false ? "dormindo" : pending ? "acordando"
    : isThinking ? "pensando"
    : status === "streaming" ? "falando"
    : empty ? "dormindo"
    : score === 83 ? "movimento" : "parado";

  const pauseChat = useEffectEvent(() => {
    if (pending) {
      setDraft(pending);
      queued.current = false; setPending("");
    }
    void stop();
  });

  useEffect(() => {
    const controller = new AbortController();
    let checking = false;
    async function refresh() {
      if (checking) return;
      checking = true;
      try {
        const response = await fetch(STATUS_API_PATH, {
          cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]),
        });
        if (!response.ok) throw new Error("Status unavailable");
        const data = await response.json();
        if (typeof data.chatEnabled !== "boolean") throw new Error("Invalid status");
        setPreview(data.preview === true);
        if (data.vpnDetected === true) markTaxado();
        syncTurnstileRequired(typeof data.turnstileRequired === "boolean" ? data.turnstileRequired : true);
        setQuotaMessage(
          data.quotaExceeded === true
            ? (typeof data.quotaMessage === "string" && data.quotaMessage.trim()
                ? data.quotaMessage.trim()
                : "Você atingiu sua cota de tokens. Tente novamente mais tarde.")
            : null,
        );
        setVersion(typeof data.activeModelVersion === "string" ? data.activeModelVersion.trim() : undefined);
        setLimit(Number.isSafeInteger(data.contextWindowTokens) && data.contextWindowTokens > 0
          ? data.contextWindowTokens : undefined);
        setGpuStatus(data.gpuStatus);
        setEnabled(data.chatEnabled);
        if (!data.chatEnabled) pauseChat();
      } catch {
        if (!controller.signal.aborted) {
          setGpuStatus("error");
          setEnabled(previous => previous ?? false);
        }
      } finally {
        checking = false;
      }
    }
    const onQuotaExceeded = (event: Event) => {
      const msg = (event as CustomEvent<string>).detail;
      setQuotaMessage(
        typeof msg === "string" && msg.trim()
          ? msg.trim()
          : "Você atingiu sua cota de tokens. Tente novamente mais tarde.",
      );
    };
    void refresh();
    const interval = setInterval(() => { if (!document.hidden) void refresh(); }, 30000);
    window.addEventListener("focus", refresh);
    window.addEventListener("polvo:refresh-status", refresh);
    window.addEventListener("polvo:quota-exceeded", onQuotaExceeded);
    return () => {
      controller.abort();
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("polvo:refresh-status", refresh);
      window.removeEventListener("polvo:quota-exceeded", onQuotaExceeded);
    };
  }, []);

  useEffect(() => {
    if (messages.length > 0 && status === "ready") {
      if (!storageIdRef.current) {
        storageIdRef.current = createChatId();
        setActiveSavedId(storageIdRef.current);
      }
      onMessagesSaved(storageIdRef.current, messages);
      window.dispatchEvent(new Event("polvo:refresh-status"));
    }
  }, [messages, status, onMessagesSaved]);









  useEffect(() => {
    if (!pending || !enabled) return;
    // Wait for the actual artwork to load. Never trap a message behind a failed image.
    const ms = vpnLocked ? 0 : !sceneLoaded ? 7000 : matchMedia("(prefers-reduced-motion: reduce)").matches ? 400 : 4700;
    const timer = setTimeout(() => { if (!queued.current) return;
      queued.current = false; setPending("");

      void sendMessage({ text: pending });
    }, ms);
    return () => clearTimeout(timer);
  }, [pending, sceneLoaded, sendMessage, enabled, vpnLocked]);

  useEffect(() => {
    if (follow.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, pending, status, score]);

  useEffect(() => {
    const el = log.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (follow.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [empty]);

  useEffect(() => () => { void stop(); }, [stop]);

  function submit(value: string) {
    const text = value.trim();
    if (!text || queued.current || busy || !enabled || quotaMessage || !turnstileReady) return;
    setDraft("");
    setConfirmReset(false);
    follow.current = true;
    if (empty && !vpnLocked && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      field.current?.blur();
      setTake(value => value + 1);
      setSceneLoaded(false);
      queued.current = true; setPending(text);
    } else {
      void sendMessage({ text });
    }
  }







  function cancel() {
    if (pending) {
      setDraft(pending);
      queued.current = false; setPending("");
    } else {
      void stop();
    }
  }

  const takeKey = `${session}-${take}`;

  const liveStatus = vpnLocked && busy ? (isThinking ? "Pensando" : "Respondendo") : pose === "dormindo" ? "Descansando" : pose === "pensando" ? "Pensando" : statusText[pose];

  return (
    <main className={css.main} data-busy={busy} data-vpn-taxado={vpnLocked || undefined}>
      <header className={css.mobileBar} aria-label="Barra do chat">
        {confirmReset ? (
          <div className={css.mobileConfirm}>
            <span>Limpar esta conversa?</span>
            <div>
              <button type="button" onClick={() => setConfirmReset(false)}>Cancelar</button>
              <button type="button" onClick={reset}>Limpar</button>
            </div>
          </div>
        ) : (
          <>
            <Link className={css.mobileBack} href="/" aria-label="Voltar ao início">
              <Icon name="back" size={18} />
            </Link>



            <div className={css.mobileMeta}>







              <div className={css.mobileScoreRow}>
                <span>QI<span className={css.scoreSuffix}> do Polvo</span></span>
                <span className={css.dial}>
                  <svg viewBox="0 0 52 38" aria-hidden="true">
                    <path d="M4 33 A23 23 0 1 1 48 33" stroke="var(--line)" />
                    <path d="M4 33 A23 23 0 1 1 48 33" pathLength="100" stroke="var(--accent)" strokeDasharray={100*(1-ratio)+" 100"} />
                    <circle cx="4" cy="33" r="2.6" fill="var(--sun)" />
                  </svg>
                  <b>{score}</b>
                </span>
                {!vpnLocked && score === 83 && <ShareScoreButton onNotice={setMobileShareNotice} compact />}
              </div>
            </div>
            <div className={css.mobileActions}>
              <ChatsDrawer
                chats={savedChats}
                activeId={activeSavedId}
                onSelect={onSelectChat}
                onDelete={onDeleteChat}
                onNewChat={reset}
                compact
              />
              <PaletteCycle className={css.mobilePalette} />
              <button
                type="button"
                className={css.mobileReset}
                disabled={empty && !draft}
                onClick={() => setConfirmReset(true)}
                aria-label="Nova conversa"
                title="Nova conversa"
              >
                <Icon name="reset" size={17} />
              </button>
            </div>
          </>
        )}
      </header>
      {mobileShareNotice && <p className={css.mobileNotice} role="status">{mobileShareNotice}</p>}
      <AdSlot page="chat" />
      <section className={css.stage} aria-label="Polvo e placar" data-pose={pose}>
        <h1>Papo com o <em>Polvo</em></h1>
        <div className={css.art}>
          <MascotArt pose={pose} take={takeKey} onLoad={pending ? () => setSceneLoaded(true) : undefined} />
        </div>
        <p className={css.status} role="status">
          {pose === "dormindo" ? <Icon name="sleep" size={18} /> : <i />}
          {liveStatus}
        </p>
        
      </section>
      <section className={css.panel} aria-label="Bate-papo">
        <div className={css.toolbar}>
          <span><Icon name="chat" size={21} />{preview ? "Prévia local" : "Conversa"}</span>
          <div className={css.toolbarActions}>
            <ChatsDrawer
              chats={savedChats}
              activeId={activeSavedId}
              onSelect={onSelectChat}
              onDelete={onDeleteChat}
              onNewChat={reset}
            />
            {confirmReset ? (
              <div className={css.confirm}>
                <button onClick={() => setConfirmReset(false)}>Cancelar</button>
                <button onClick={reset}>Limpar conversa</button>
              </div>
            ) : (
              <button disabled={empty && !draft} onClick={() => setConfirmReset(true)}>
                <Icon name="reset" size={16} />Nova conversa
              </button>
            )}
          </div>
        </div>
        {empty && enabled === false ? (
          <div className={css.welcome} role="status">
            <section className={css.pause}>
              <h2>Pausa pro <em>café.</em></h2>
              <p>{pauseMessage(gpuStatus)} Volte daqui a pouco pra conversar com o Polvo.</p>
            </section>
          </div>
        ) : empty && quotaMessage ? (
          <div className={css.welcome} role="status">
            <section className={css.pause}><h2>Cota <em>atingida.</em></h2><p>{quotaMessage}</p></section>
          </div>
        ) : empty ? <Welcome choose={submit} /> : (
          <div className={css.log} ref={log} role="log" aria-label="Mensagens" aria-live="polite"
            aria-busy={busy} tabIndex={0} onScroll={event => {
              const el = event.currentTarget;
              follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 56;
            }}>






            {messages.map((m, idx) => {
              const text = plain(m);
              const thought = m.role === "assistant" ? reasoning(m) : "";
              const msgThinking = m.role === "assistant" && idx === messages.length - 1 && isThinking;
              if (m.role === "assistant" && !text && !thought && !msgThinking) return null;
              const bubbles = m.role === "assistant" && text ? splitPolvoBubbles(text) : [];
              return (
                <div className={css.message} data-role={m.role} key={m.id}>
                  <span>{m.role === "user" ? "Você" : "Polvo"}</span>
                  {m.role === "assistant" && <Thought text={thought} thinking={msgThinking} />}
                  {m.role === "user" && text && <p>{text}</p>}
                  {m.role === "assistant" && bubbles.length > 0 && (
                    <div className={css.bubbles} data-bubbles={bubbles.length}>
                      {bubbles.map((bubble, bIdx) => {
                        const pos = bubbles.length === 1
                          ? "single"
                          : bIdx === 0
                            ? "first"
                            : bIdx === bubbles.length - 1
                              ? "last"
                              : "middle";
                        if (bubble.kind === "code") {
                          return (
                            <div key={bIdx} className={css.codeBubble} data-bubble="code" data-pos={pos}>
                              {bubble.language && <div className={css.codeHeader}>{bubble.language}</div>}
                              <pre><code>{bubble.content}</code></pre>
                            </div>
                          );
                        }
                        return (
                          <p key={bIdx} className={css.bubble} data-bubble="text" data-pos={pos}>
                            {bubble.content}
                          </p>
                        );
                      })}
                    </div>
                  )}
                  {m.role === "assistant" && <Telemetry metrics={m.metadata} />}
                </div>
              );
            })}
            {pending && <div className={css.message} data-role="user"><span>Você</span><p>{pending}</p></div>}


            {quotaMessage && enabled ? (
              <div className={css.retry} role="alert">{quotaMessage}</div>
            ) : status === "error" && enabled && (
              <div className={css.retry} role="alert">
                {error instanceof RateLimit ? error.message : "A resposta não chegou."}{" "}
                <button onClick={() => void regenerate()}>Tentar de novo</button>
              </div>
            )}
            {suggestions.length > 0 && (
              <div className={css.more}>
                {suggestions.map(topic => (
                  <button key={topic.label} onClick={() => submit(topic.text)} title={topic.text}>
                    {topic.label} <Icon name="prompt" size={14}/>
                  </button>
                ))}
              </div>
            )}
            {!vpnLocked && score === 83 && !busy && enabled && <p className={css.win}>Chegou aos 83! Pode continuar o papo.</p>}
          </div>
        )}
        <form className={css.compose} onSubmit={event => { event.preventDefault(); submit(draft); }}>
          <div className={css.inputRow}>
            <ModelPicker version={version} />
            <textarea aria-label="Mensagem para o Polvo" ref={field} rows={1} maxLength={640} value={draft}
              placeholder={enabled === false ? "Chat em pausa" : quotaMessage ? "Cota de tokens atingida" : "Escreva pro Polvo…"} disabled={!enabled || Boolean(quotaMessage)} readOnly={!!pending} onFocus={refreshTurnstileIfExpired} onChange={e => { refreshTurnstileIfExpired(); setDraft(e.target.value); }}
              onKeyDown={e => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submit(draft);
                }
              }}/>
            {busy ? <button key="stop" type="button" onClick={cancel} aria-label="Interromper"><Icon name="stop" /></button> :
              <button key="send" type="submit" disabled={!enabled || Boolean(quotaMessage) || !turnstileReady || !draft.trim()} aria-label="Enviar mensagem"><Icon name="send" size={23} /></button>}
          </div>
          <TurnstileWidget className={css.turnstile} />
          <aside className={css.context}>
            <svg aria-hidden="true" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" fill="none"><path d="M2 6L10 2L18 6L10 10Z M2 10L10 14L18 10 M2 14L10 18L18 14"/></svg>
            {draft.length > 550 ? (640-draft.length)+" caracteres restantes" : (
              <>
                <span>{used === undefined && !limit ? "Aguardando dados" : <><b>{count(used)}{limit ? " / "+count(limit) : ""}</b> tokens</>}</span>
                {vpnLocked && <em className={css.quotaNotice}>Cota reduzida para 1.300 tokens</em>}
              </>
            )}
          </aside>
        </form>
      </section>
    </main>
  );
}

export default function Conversation() {
  const [session, setSession] = useState(0);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [initialMessages, setInitialMessages] = useState<Message[]>([]);
  const savedChats = useSyncExternalStore(
    subscribeSavedChats,
    getSavedChatsSnapshot,
    getSavedChatsServerSnapshot,
  );
  const theme = usePalette();

  const handleMessagesSaved = useCallback((chatId: string, messages: Message[]) => {
    upsertSavedChat(getSavedChatsSnapshot(), chatId, messages);
  }, []);

  function startNewChat() {
    setActiveChatId(null);
    setInitialMessages([]);
    setSession(value => value + 1);
  }

  function handleSelectChat(chat: SavedChat) {
    setActiveChatId(chat.id);
    setInitialMessages(chat.messages);
    setSession(value => value + 1);
  }

  function handleDeleteChat(chatId: string) {
    removeSavedChat(getSavedChatsSnapshot(), chatId);
    if (chatId === activeChatId) {
      startNewChat();
    }
  }

  return (
    <div className={`site-root ${css.page}`} data-theme={theme}>
      <header className={css.header}>
        <Link className="brand" href="/"><BrandLogo /></Link>
        <Palettes />
        <Link className={css.back} href="/"><Icon name="back" size={17} />Início</Link>
      </header>
      <Session
        key={session}
        chatId={activeChatId}
        initialMessages={initialMessages}
        savedChats={savedChats}
        onMessagesSaved={handleMessagesSaved}
        onSelectChat={handleSelectChat}
        onDeleteChat={handleDeleteChat}
        session={session}
        reset={startNewChat}
      />
      <Promenade />
    </div>
  );
}
