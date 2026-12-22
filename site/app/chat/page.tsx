import type { Metadata, Viewport } from "next";
import Conversation from "./conversation";

export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export const metadata: Metadata = {
  title: "Papo com o Polvo | IA popular",
  description: "Acorde o Polvo, puxe um assunto e leve o QI dele de 100 a 83 pontos.",
};

export default function ChatPage() {
  return <Conversation />;
}
