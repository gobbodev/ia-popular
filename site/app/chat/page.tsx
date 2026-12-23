import type { Viewport } from "next";
import { pageMetadata } from "../seo";
import Conversation from "./conversation";

export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export const metadata = pageMetadata(
  "/chat",
  "Chat com o Polvo | IA Popular",
  "Pergunte quem é a Letícia ou puxe outro assunto. Converse em português com o Polvo, a IA brasileira de oito braços e chapéu de palha.",
);

export default function ChatPage() {
  return <Conversation />;
}
