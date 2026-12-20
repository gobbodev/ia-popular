"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import AdSlot from "../ad-slot";

import { BrandMark, Promenade } from "../home-art";
import { MascotArt, type Pose } from "../mascot";
import { PaletteCycle, Palettes, usePalette } from "../palettes";
import { Icon, topics } from "./art";
import css from "./chat.module.css";

const api = process.env.NEXT_PUBLIC_POLVO_CHAT_PATH || "/api/chat";
const preview = api === "/api/chat";

function plain(message: UIMessage) {
  return message.parts.map(part => part.type === "text" ? part.text : "").join("");
}

type Metrics = { promptTokens?: number; completionTokens?: number; tokensPerSecond?: number; ttftMs?: number };
type Message = UIMessage<Metrics>;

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

const transport = new DefaultChatTransport<Message>({
  api,
  async fetch(url, options) {
    const response = await fetch(url, options);
    if (response.status === 429) {
      const delay = Number(response.headers.get("Retry-After"));
      const wait = delay > 0 && Number.isFinite(delay) ? "em " + Math.ceil(delay) + " s" : "daqui a pouco";
      throw new RateLimit("Opa, muita mensagem de uma vez! Tente de novo " + wait + ".");
    }
    if (response.status === 503) window.dispatchEvent(new Event("polvo:refresh-status"));
    return response;
  },
  prepareSendMessagesRequest({ messages, id }) {
    const last = messages[messages.length - 1];
    if (preview) {
      return { body: { text: plain(last), turn: messages.filter(m => m.role === "assistant").length } };
    }
    return { body: { id, messages: messages.map(m => ({ role: m.role, content: plain(m) })) } };
  },
});

const followUps = [
  { label: "A tatuagem", text: "Qual é a história dessa tatuagem de palhaço?", match: /tatuagem|palhaço/i },
  { label: "Uma piada", text: "Me conta uma piada!", match: /piada|samba/i },
  { label: "Oito braços", text: "Como é ter oito braços?", match: /braços|tentáculo/i },
  { label: "O placar", text: "Como funciona o QI do Polvo?", match: /qi|pontos/i },
];

const statusText = {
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

function Session({ reset, session }: { reset: () => void; session: number }) {
  const [enabled, setEnabled] = useState<boolean>();
  const [draft, setDraft] = useState("");
  const [version, setVersion] = useState<string>();
  const [limit, setLimit] = useState<number>();
  const queued = useRef(false);
  const [take, setTake] = useState(0);
  const [sceneLoaded, setSceneLoaded] = useState(false);
  const [pending, setPending] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [mobileShareNotice, setMobileShareNotice] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const field = useRef<HTMLTextAreaElement>(null);
  const { messages, sendMessage, status, error, stop, regenerate } = useChat<Message>({
    transport,
  });

  const busy = status === "submitted" || status === "streaming" || !!pending;
  const empty = messages.length === 0 && !pending;
  const last = messages.findLast(m => m.role === "assistant")?.metadata;
  const prompt = last?.promptTokens, completion = last?.completionTokens;
  const used = typeof prompt === "number" && Number.isSafeInteger(prompt) && prompt >= 0 &&
    typeof completion === "number" && Number.isSafeInteger(completion) && completion >= 0
    ? prompt + completion : undefined;
  const ratio = limit && used !== undefined ? Math.min(1, used / limit) : 0;
  const score = 100 - Math.floor(17 * ratio);
  const count = (n?: number) => n?.toLocaleString("pt-BR") ?? "—";
  const suggestions = enabled && preview && !empty && status === "ready" && !pending && score > 83
    ? followUps.filter(topic => !messages.some(m => topic.match.test(plain(m)))).slice(0, 2)
    : [];
  const pose: Pose = enabled === false ? "dormindo" : pending ? "acordando"
    : status === "streaming" ? "falando"

    : status === "submitted" ? "pensando"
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
        const response = await fetch(process.env.NEXT_PUBLIC_POLVO_STATUS_PATH || "/v1/status", {
          cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]),
        });
        if (!response.ok) throw new Error("Status unavailable");
        const data = await response.json();
        if (typeof data.chatEnabled !== "boolean") throw new Error("Invalid status");
        setVersion(typeof data.activeModelVersion === "string" ? data.activeModelVersion.trim() : undefined);
        setLimit(Number.isSafeInteger(data.contextWindowTokens) && data.contextWindowTokens > 0
          ? data.contextWindowTokens : undefined);
        setEnabled(data.chatEnabled);
        if (!data.chatEnabled) pauseChat();
      } catch {
        if (!controller.signal.aborted) setEnabled(previous => previous ?? preview);
      } finally {
        checking = false;
      }
    }
    void refresh();
    const interval = setInterval(() => { if (!document.hidden) void refresh(); }, 30000);
    window.addEventListener("focus", refresh);
    window.addEventListener("polvo:refresh-status", refresh);
    return () => {
      controller.abort();
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("polvo:refresh-status", refresh);
    };
  }, []);









  useEffect(() => {
    if (!pending || !enabled) return;
    // Wait for the actual artwork to load. Never trap a message behind a failed image.
    const ms = !sceneLoaded ? 7000 : matchMedia("(prefers-reduced-motion: reduce)").matches ? 400 : 4700;
    const timer = setTimeout(() => { if (!queued.current) return;
      queued.current = false; setPending("");

      void sendMessage({ text: pending });
    }, ms);
    return () => clearTimeout(timer);
  }, [pending, sceneLoaded, sendMessage, enabled]);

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
    if (!text || queued.current || busy || !enabled) return;
    setDraft("");
    setConfirmReset(false);
    follow.current = true;
    if (empty && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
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

  const liveStatus = pose === "dormindo" ? "Descansando" : pose === "pensando" ? "Pensando" : statusText[pose];

  return (
    <main className={css.main} data-busy={busy}>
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
                <span>QI do Polvo</span>
                <span className={css.dial}>
                  <svg viewBox="0 0 52 38" aria-hidden="true">
                    <path d="M4 33 A23 23 0 1 1 48 33" stroke="var(--line)" />
                    <path d="M4 33 A23 23 0 1 1 48 33" pathLength="100" stroke="var(--accent)" strokeDasharray={100*(1-ratio)+" 100"} />
                    <circle cx="4" cy="33" r="2.6" fill="var(--sun)" />
                  </svg>
                  <b>{score}</b>
                </span>
                {score === 83 && <ShareScoreButton onNotice={setMobileShareNotice} compact />}
              </div>
            </div>
            <div className={css.mobileActions}>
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
        {empty && enabled === false ? (
          <div className={css.welcome} role="status">




            <section className={css.pause}><h2>Pausa pro <em>café.</em></h2><p>O chat está em pausa. Volte daqui a pouco pra conversar com o Polvo.</p></section>
          </div>
        ) : empty ? <Welcome choose={submit} /> : (
          <div className={css.log} ref={log} role="log" aria-label="Mensagens" aria-live="polite"
            aria-busy={busy} tabIndex={0} onScroll={event => {
              const el = event.currentTarget;
              follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 56;
            }}>






            {messages.map(m => (
              <div className={css.message} data-role={m.role} key={m.id}>
                <span>{m.role === "user" ? "Você" : "Polvo"}</span>
                <p>{plain(m)}</p>
                {m.role === "assistant" && <Telemetry metrics={m.metadata} />}
              </div>
            ))}
            {pending && <div className={css.message} data-role="user"><span>Você</span><p>{pending}</p></div>}


            {status === "error" && enabled && (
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
            {score === 83 && !busy && enabled && <p className={css.win}>Chegou aos 83! Pode continuar o papo.</p>}
          </div>
        )}
        <form className={css.compose} onSubmit={event => { event.preventDefault(); submit(draft); }}>
          <div>
            <ModelPicker version={version} />
            <textarea aria-label="Mensagem para o Polvo" ref={field} rows={1} maxLength={640} value={draft}
              placeholder={enabled === false ? "Chat em pausa" : "Escreva pro Polvo…"} disabled={!enabled} readOnly={!!pending} onChange={e => setDraft(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submit(draft);
                }
              }}/>
            {busy ? <button key="stop" type="button" onClick={cancel} aria-label="Interromper"><Icon name="stop" /></button> :
              <button key="send" type="submit" disabled={!enabled || !draft.trim()} aria-label="Enviar mensagem"><Icon name="send" size={23} /></button>}
          </div>
          <aside className={css.context}>
              <svg aria-hidden="true" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" fill="none"><path d="M2 6L10 2L18 6L10 10Z M2 10L10 14L18 10 M2 14L10 18L18 14"/></svg>
              {draft.length > 550 ? (640-draft.length)+" caracteres restantes" :
                <span>Contexto · {used === undefined && !limit ? "Aguardando dados" : <><b>{count(used)}{limit ? " / "+count(limit) : ""}</b> tokens</>}</span>}
            </aside>
        </form>
      </section>
    </main>
  );
}

export default function Conversation() {
  const [session, setSession] = useState(0);
  const theme = usePalette();
  return (
    <div className={`site-root ${css.page}`} data-theme={theme}>
      <header className={css.header}>
        <Link className="brand" href="/"><BrandMark />IA popular</Link>
        <Palettes />
        <Link className={css.back} href="/"><Icon name="back" size={17} />Início</Link>
      </header>
      <Session key={session} session={session} reset={() => setSession(value => value + 1)} />
      <Promenade />
    </div>
  );
}
