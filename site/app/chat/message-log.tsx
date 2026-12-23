import { useEffect, useRef, type ReactNode } from "react";
import css from "./messages.module.css";
import type { PolvoMessage } from "./history";
import { Message, UserMessage } from "./message";
import { messageText } from "./message-text";
import { Icon } from "./art";

const NEAR_END_PX = 56;

/** Lista de mensagens. Acompanha o fim, a menos que o visitante role para cima. */
export function MessageLog({ messages, pending, busy, thinking, children }: {
  messages: PolvoMessage[];
  pending: string;
  busy: boolean;
  thinking: boolean;
  children: ReactNode;
}) {
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const sent = messages.filter(message => message.role === "user").length + (pending ? 1 : 0);

  // Mandar uma mensagem volta para o fim.
  useEffect(() => { follow.current = true; }, [sent]);

  useEffect(() => {
    if (follow.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  });

  useEffect(() => {
    const element = log.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      if (follow.current) element.scrollTop = element.scrollHeight;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={css.log} ref={log} role="log" aria-label="Mensagens" aria-live="polite" aria-busy={busy} tabIndex={0}
      onScroll={event => {
        const element = event.currentTarget;
        follow.current = element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_END_PX;
      }}>
      {messages.map((message, index) => (
        <Message key={message.id} message={message} thinking={thinking && index === messages.length - 1} />
      ))}
      {pending && <UserMessage text={pending} />}
      {children}
    </div>
  );
}

export function LogAlert({ children }: { children: ReactNode }) {
  return <div className={css.alert} role="alert">{children}</div>;
}

/** Lugar na fila. Fica no `log`, que ja avisa leitores de tela a cada mudanca. */
export function QueuePlace({ ahead }: { ahead: number }) {
  return (
    <p className={css.queue}>
      {ahead === 0 ? "Você é a próxima pessoa da fila." : ahead === 1 ? "Tem 1 pessoa na sua frente." : `Tem ${ahead} pessoas na sua frente.`}
    </p>
  );
}

export function WinNotice() {
  return <p className={css.win}>Chegou aos 83! Pode continuar o papo.</p>;
}

const FOLLOW_UPS = [
  { label: "A tatuagem", text: "Qual é a história dessa tatuagem de palhaço?", match: /tatuagem|palhaço/i },
  { label: "Uma piada", text: "Me conta uma piada!", match: /piada|samba/i },
  { label: "Oito braços", text: "Como é ter oito braços?", match: /braços|tentáculo/i },
  { label: "O placar", text: "Como funciona o QI do Polvo?", match: /qi|pontos/i },
];

/** Proximos assuntos, usados so na previa sem API. */
export function FollowUps({ messages, choose }: { messages: PolvoMessage[]; choose: (text: string) => void }) {
  const topics = FOLLOW_UPS.filter(topic => !messages.some(message => topic.match.test(messageText(message)))).slice(0, 2);
  if (topics.length === 0) return null;
  return (
    <div className={css.followUps}>
      {topics.map(topic => (
        <button key={topic.label} type="button" onClick={() => choose(topic.text)} title={topic.text}>
          {topic.label} <Icon name="prompt" size={14} />
        </button>
      ))}
    </div>
  );
}
