"use client";

import Image from "next/image";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import css from "./clip-player.module.css";

type YouTubePlayer = {
  setPlaybackRate(rate: number): void;
  destroy(): void;
};

type YouTubeApi = {
  ready(callback: () => void): void;
  Player: new (frame: HTMLIFrameElement, options: {
    events: { onReady(event: { target: YouTubePlayer }): void };
  }) => YouTubePlayer;
};

/** Capa do video. O YouTube so carrega depois do clique. */
export default function ClipPlayer({ clip }: { clip: string }) {
  const player = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [origin, setOrigin] = useState("");
  const [api, setApi] = useState<YouTubeApi>();

  useEffect(() => {
    if (!origin || !api || !frame.current) return;
    const video = new api.Player(frame.current, {
      // Só na abertura, para respeitar mudanças manuais de velocidade.
      events: { onReady: ({ target }) => target.setPlaybackRate(1.25) },
    });
    return () => video.destroy();
  }, [api, origin]);

  function connectPlayer() {
    const yt = (window as Window & { YT?: YouTubeApi }).YT;
    yt?.ready(() => setApi(yt));
  }

  return (
    <>
      <div className={css.film}>
        <button type="button" className={css.poster} onClick={() => { setOrigin(window.location.origin); player.current?.showModal(); }} aria-label="Assistir ao trecho de Lula sobre inteligência artificial no G20">
          <span className={css.label}>G20 · MIAMI</span>
          <b>“Nóis quer,<br/>nóis vai”</b>
          <span className={css.play}><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 2L18 10L4 18Z" fill="currentColor"/></svg> Assistir ao trecho</span>
          <Image src="/mascote/polvo.svg" width={380} height={310} unoptimized alt=""/>
        </button>
      </div>
      <dialog ref={player} className={css.player} aria-label="Trecho da coletiva no G20"
        onClose={() => setOrigin("")}>
        <form method="dialog"><button type="submit">Fechar vídeo ×</button></form>
        {origin && (
          <>
            <iframe ref={frame}
              src={`https://www.youtube-nocookie.com/embed/${clip}?autoplay=1&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(origin)}`}
              title="Lula fala sobre uma inteligência artificial popular no G20"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin" />
            <Script src="https://www.youtube.com/iframe_api" onReady={connectPlayer} />
          </>
        )}
      </dialog>
    </>
  );
}
