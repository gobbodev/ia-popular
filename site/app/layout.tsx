import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.iapopular.com"),
  title: "IA popular",
  description: "Converse com o Polvo, conheça a inspiração do personagem e desafie sua memória em três rodadas.",
  alternates: {
    canonical: "/",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
