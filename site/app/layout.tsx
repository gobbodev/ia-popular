import { pageMetadata, siteName, siteUrl } from "./seo";
import "./globals.css";

export const metadata = pageMetadata(
  "/",
  "IA Popular | Converse com o Polvo, uma IA brasileira",
  "Oito braços, uma latinha e muita conversa. Conheça o Polvo, um chatbot em português, jogue o desafio da memória e veja como a IA foi treinada.",
);

const website = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: siteName,
  alternateName: "IA do Polvo",
  url: siteUrl.href,
  inLanguage: "pt-BR",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(website).replace(/</g, "\\u003c") }}
        />
        {children}
      </body>
    </html>
  );
}
