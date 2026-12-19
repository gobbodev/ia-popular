import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IA do Polvo | Lab do Polvo",
  description: "Entre no jogo da memória, encontre os três pares e ajude o Polvo a chegar aos 83 pontos. Conheça a história da IA do Polvo.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
