import type { Metadata } from "next";

export const siteName = "IA Popular";
export const siteUrl = new URL("https://www.iapopular.com");

const image = {
  url: new URL("/ia-popular.png", siteUrl),
  width: 1200,
  height: 630,
  type: "image/png",
  alt: "A IA do Polvo, com o mascote amarelo de chapéu de palha e latinha na mão à beira-mar.",
};

export function pageMetadata(path: string, title: string, description: string): Metadata {
  const url = new URL(path, siteUrl);
  return {
    metadataBase: siteUrl,
    applicationName: siteName,
    title,
    description,
    alternates: { canonical: url },
    robots: { "max-image-preview": "large" },
    openGraph: {
      type: "website",
      siteName,
      locale: "pt_BR",
      url,
      title,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
