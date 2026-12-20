import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IA popular",
  description: "Converse com o Polvo, conheça a inspiração do personagem e desafie sua memória em três rodadas.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
