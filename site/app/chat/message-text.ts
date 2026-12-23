import type { UIMessage } from "ai";

const join = (message: UIMessage, type: "text" | "reasoning") =>
  message.parts.map(part => (part.type === type ? part.text : "")).join("");

export const messageText = (message: UIMessage) => join(message, "text");
export const messageReasoning = (message: UIMessage) => join(message, "reasoning").trim();
