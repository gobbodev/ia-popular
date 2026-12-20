"use client";

import { useEffect, useRef, useState } from "react";
import { apiClient, type paths } from "../src/lib/api/client";
import css from "./ad-slot.module.css";

type AdResponse =
  paths["/v1/ads"]["get"]["responses"]["200"]["content"]["application/json"];

const API_BASE = (process.env.NEXT_PUBLIC_POLVO_API_URL ?? "").replace(/\/$/, "");
const MOBILE_QUERY = "(max-width: 760px)";

function Placeholder({ compactTag }: { compactTag?: boolean }) {
  return (
    <div className={css.space}>
      {compactTag && <em className={css.tag}>Publi</em>}
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 9h6l10-5v15L9 14H3zM9 9v5M5 14l2 6h4l-2-6m13-4v3" />
      </svg>
      Anuncie aqui
    </div>
  );
}

const ADS_ENABLED = false;
export default function AdSlot(props: { page: "home" | "chat" }) {
  return ADS_ENABLED ? <ActiveSlot {...props}/> : null;
}
function ActiveSlot({ page }: { page: "home" | "chat" }) {
  const [ad, setAd] = useState<AdResponse | null>(null);
  const impressionSentFor = useRef<number | null>(null);

  useEffect(() => {
    if (!API_BASE) return;

    const mql = window.matchMedia(MOBILE_QUERY);
    let activeController: AbortController | null = null;

    async function load() {
      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;
      const device = mql.matches ? "mobile" : "desktop";

      try {
        const { data } = await apiClient.GET("/v1/ads", {
          params: { query: { page, device } },
          signal: controller.signal,
        });
        if (!controller.signal.aborted && data) {
          setAd(data);
        }
      } catch {
        if (!controller.signal.aborted) setAd(null);
      }
    }

    void load();
    const onChange = () => void load();
    mql.addEventListener("change", onChange);
    return () => {
      activeController?.abort();
      mql.removeEventListener("change", onChange);
    };
  }, [page]);

  const campaignId = ad?.enabled && ad.provider === "direct" ? ad.campaign?.id ?? null : null;

  useEffect(() => {
    if (!API_BASE || campaignId === null || impressionSentFor.current === campaignId) return;
    impressionSentFor.current = campaignId;
    void apiClient
      .POST("/v1/ads/{id}/impression", {
        params: { path: { id: campaignId } },
      })
      .catch(() => {
        // Impressao e best-effort; nao afeta a renderizacao do banner.
      });
  }, [campaignId]);

  const campaign = ad?.enabled && ad.provider === "direct" ? ad.campaign : null;

  return (
    <aside className={css[page]} aria-label="Publicidade">
      <span className={css.label}>Publicidade</span>
      {campaign ? (
        <a
          className={`${css.space} ${css.banner}`}
          href={`${API_BASE}${campaign.clickPath}`}
          target="_blank"
          rel="noopener noreferrer sponsored"
          aria-label={`Publicidade: ${campaign.sponsorName}`}
        >
          {page === "chat" && <em className={`${css.tag} ${css.tagOverlay}`}>Publi</em>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className={css.bannerImg}
            src={campaign.imageUrl}
            alt={campaign.altText}
            loading="lazy"
          />
        </a>
      ) : (
        <Placeholder compactTag={page === "chat"} />
      )}
    </aside>
  );
}
