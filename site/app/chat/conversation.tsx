"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import AdSlot from "../ad-slot";
import { scores } from "../score";
import { BrandMark, Promenade } from "../home-art";
import { MascotArt, watchGpu, type GpuStatus, type Pose } from "../mascot";
import { Palettes, usePalette } from "../palettes";
import { Flag, Icon, topics } from "./art";
import css from "./chat.module.css";

const api = process.env.NEXT_PUBLIC_POLVO_CHAT_PATH || "/api/chat";
const preview = api === "/api/chat";

function plain(message: UIMessage) {
  return message.parts.map(part => part.type === "text" ? part.text : "").join("");
}

type Metrics = { tokensPerSecond?: number; ttftMs?: number };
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
  { label: "A tatuagem", text: "E esse palhaço na barriga?", match: /tatuagem|palhaço/i },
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

function Score({ rounds }: { rounds: number }) {
  const [notice, setNotice] = useState("");
  const score = scores[rounds];

  async function share() {
    const text = "Levei o QI do Polvo de 100 a 83 em três respostas! Bora tentar?";
    const url = location.origin + "/chat";
    try {
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(text + " " + url);
        setNotice("Resultado copiado!");
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) setNotice(text + " " + url);
    }
  }

  return (
    <div className={css.score}>
      <div className={css.points}>
        <span aria-live="polite">QI<span> do Polvo</span> <strong>{score}</strong></span>
        {rounds < 3 ? <span>Meta <b>83</b></span> :
          <button onClick={share} aria-label="Compartilhar resultado"><Icon name="share" size={16} /> Compartilhar</button>}
      </div>
      <div className={css.track} role="progressbar" aria-label="Respostas até a meta"
        aria-valuenow={rounds} aria-valuemin={0} aria-valuemax={3}>
        <div style={{ width: (rounds / 3) * 100 + "%" }} />
        {[0, 1, 2].map(i => <i key={i} data-done={rounds >= i} style={{ left: i * 100 / 3 + "%" }}/>)}
        <Flag />
      </div>
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}

function Welcome({ choose }: { choose: (text: string) => void }) {
  return (
    <div className={css.welcome}>
      <h2>Puxa um <em>assunto!</em></h2>
      <p>Três respostas pra levar o QI de 100 a 83.</p>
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

function Session({ reset, session }: { reset: () => void; session: number }) {
  const [enabled, setEnabled] = useState<boolean>();
  const [draft, setDraft] = useState("");
  const [rounds, setRounds] = useState(0);
  const [gpu, setGpu] = useState<GpuStatus>(preview ? "idle" : "ready");
  const [take, setTake] = useState(0);
  const [sceneLoaded, setSceneLoaded] = useState(false);
  const [pending, setPending] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const field = useRef<HTMLTextAreaElement>(null);
  const { messages, sendMessage, status, error, stop, regenerate } = useChat<Message>({
    transport,
    onFinish({ message, isAbort, isError, isDisconnect }) {
      if (!isAbort && !isError && !isDisconnect && message.role === "assistant" && plain(message).trim()) {
        setRounds(value => Math.min(3, value + 1));
      }
    },
  });

  const busy = status === "submitted" || status === "streaming" || !!pending;
  const empty = messages.length === 0 && !pending;
  const suggestions = enabled && preview && !empty && status === "ready" && !pending && rounds < 3
    ? followUps.filter(topic => !messages.some(m => topic.match.test(plain(m)))).slice(0, 2)
    : [];
  const pose: Pose = enabled === false ? "dormindo" : pending ? "acordando"
    : status === "streaming" ? "falando"
    : gpu === "starting" ? "acordando"
    : status === "submitted" ? "pensando"
    : gpu === "idle" || gpu === "error" ? "dormindo"
    : rounds === 3 ? "movimento" : "parado";

  const pauseChat = useEffectEvent(() => {
    if (pending) {
      setDraft(pending);
      setPending("");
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
    if (preview) return;
    return watchGpu((next, previous) => {
      setGpu(next);
      if (next === "starting" && previous === "idle") setTake(value => value + 1);
    });
  }, []);

  useEffect(() => {
    if (!pending || !enabled) return;
    // Wait for the actual artwork to load. Never trap a message behind a failed image.
    const ms = !sceneLoaded ? 12000 : matchMedia("(prefers-reduced-motion: reduce)").matches ? 400 : 8000;
    const timer = setTimeout(() => {
      setPending("");
      setGpu("ready");
      void sendMessage({ text: pending });
    }, ms);
    return () => clearTimeout(timer);
  }, [pending, sceneLoaded, sendMessage, enabled]);

  useEffect(() => {
    if (follow.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, pending, status, rounds]);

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
    if (!text || busy || !enabled) return;
    setDraft("");
    setConfirmReset(false);
    follow.current = true;
    if (preview && gpu === "idle") {
      field.current?.blur();
      setTake(value => value + 1);
      setSceneLoaded(false);
      setPending(text);
    } else {
      void sendMessage({ text });
    }
  }

  function skip() {
    setPending("");
    setGpu("ready");
    void sendMessage({ text: pending });
  }

  function cancel() {
    if (pending) {
      setDraft(pending);
      setPending("");
    } else {
      void stop();
    }
  }

  return (
    <main className={css.main} data-busy={busy}>
      <AdSlot page="chat" />
      <section className={css.stage} aria-label="Polvo e placar" data-pose={pose}>
        <h1>Papo com o <em>Polvo</em></h1>
        <div className={css.art}>
          <MascotArt pose={pose} take={`${session}-${take}`} onLoad={pending ? () => setSceneLoaded(true) : undefined} />
        </div>
        <p className={css.status} role="status">
          {pose === "dormindo" ? <Icon name="sleep" size={18} /> : <i />}
          {enabled === false ? "Polvo descansando" : statusText[pose]}
        </p>
        <Score rounds={rounds} />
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
            <h2>Polvo <em>descansando</em></h2>
            <p>O chat está em pausa. Assim que o Polvo voltar, você pode mandar sua pergunta por aqui.</p>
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
            {pending && enabled && <button className={css.skip} onClick={skip}>Pular cena <Icon name="skip" size={14}/></button>}
            {status === "submitted" && <p className={css.wait}>O Polvo está {pose === "acordando" ? "acordando" : "pensando"}…</p>}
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
            {rounds === 3 && !busy && enabled && <p className={css.win}>Chegou aos 83! Pode continuar o papo.</p>}
          </div>
        )}
        <form className={css.compose} onSubmit={event => { event.preventDefault(); submit(draft); }}>
          <div>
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
          <p>{enabled === false ? "Volte daqui a pouco pra continuar o papo." : draft.length > 550 ? (640 - draft.length) + " caracteres restantes" :
            preview ? "Respostas prontas para testar o chat." : "Três respostas pra chegar aos 83."}</p>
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
        <Link className="brand" href="/"><BrandMark />Lab do Polvo</Link>
        <Palettes />
        <Link className={css.back} href="/"><Icon name="back" size={17} />Início</Link>
      </header>
      <Session key={session} session={session} reset={() => setSession(value => value + 1)} />
      <Promenade />
    </div>
  );
}
