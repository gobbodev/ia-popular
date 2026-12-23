import { memo } from "react";
import { splitPolvoBubbles, type PolvoBubble } from "./bubbles";
import css from "./messages.module.css";
import type { ChatMetrics, PolvoMessage } from "./history";
import { messageReasoning, messageText } from "./message-text";
import { Thought } from "./thought";

const measured = (value?: number) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null);

function Telemetry({ metrics }: { metrics?: ChatMetrics }) {
  const speed = measured(metrics?.tokensPerSecond);
  const ttft = measured(metrics?.ttftMs);
  if (speed === null && ttft === null) return null;
  const values = [
    speed !== null && `${speed.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} tok/s`,
    ttft !== null && `TTFT ${Math.round(ttft)} ms`,
  ].filter(Boolean);
  return <small className={css.telemetry} title="Tokens por segundo e tempo até o primeiro token">{values.join(" · ")}</small>;
}

function position(index: number, total: number) {
  if (total === 1) return "single";
  if (index === 0) return "first";
  return index === total - 1 ? "last" : "middle";
}

function Bubble({ bubble, pos }: { bubble: PolvoBubble; pos: string }) {
  if (bubble.kind === "text") return <p className={css.bubble} data-bubble="text" data-pos={pos}>{bubble.content}</p>;
  return (
    <div className={css.code} data-bubble="code" data-pos={pos}>
      {bubble.language && <div className={css.language}>{bubble.language}</div>}
      <pre><code>{bubble.content}</code></pre>
    </div>
  );
}

export function UserMessage({ text }: { text: string }) {
  return <div className={css.message} data-role="user"><span className={css.author}>Você</span>{text && <p className={css.bubble}>{text}</p>}</div>;
}

function PolvoReply({ message, thinking }: { message: PolvoMessage; thinking: boolean }) {
  const text = messageText(message);
  const thought = messageReasoning(message);
  if (!text && !thought && !thinking) return null;
  const bubbles = splitPolvoBubbles(text);
  return (
    <div className={css.message} data-role="assistant">
      <span className={css.author}>Polvo</span>
      <Thought text={thought} thinking={thinking} />
      {bubbles.length > 0 && (
        <div className={css.bubbles} data-bubbles={bubbles.length}>
          {bubbles.map((bubble, index) => (
            <Bubble key={index} bubble={bubble} pos={position(index, bubbles.length)} />
          ))}
        </div>
      )}
      <Telemetry metrics={message.metadata} />
    </div>
  );
}

/** `memo`: enquanto uma resposta chega, so a mensagem dela renderiza de novo. */
export const Message = memo(function Message({ message, thinking }: { message: PolvoMessage; thinking: boolean }) {
  return message.role === "user"
    ? <UserMessage text={messageText(message)} />
    : <PolvoReply message={message} thinking={thinking} />;
});
