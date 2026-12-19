import type { Metadata } from "next";
import Conversation from "./conversation";

export const metadata: Metadata = {
  title: "Papo com o Polvo | Lab do Polvo",
  description: "Acorde o Polvo, puxe um assunto e leve o QI dele de 100 a 83 pontos.",
};

export default function ChatPage() {
  return <Conversation />;
}
