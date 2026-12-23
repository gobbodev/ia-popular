"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import css from "./clip-player.module.css";

/** Capa do video. O YouTube so carrega depois do clique. */
export default function ClipPlayer({ clip }: { clip: string }) {
  const player = useRef<HTMLDialogElement>(null);
  const [playing, setPlaying] = useState(false);
  return (
    <>
      <div className={css.film}>
        <button type="button" className={css.poster} onClick={() => { setPlaying(true); player.current?.showModal(); }} aria-label="Assistir ao trecho de Lula sobre inteligência artificial no G20">
          <span className={css.label}>G20 · MIAMI</span>
          <b>“Nóis quer,<br/>nóis vai”</b>
          <span className={css.play}><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 2L18 10L4 18Z" fill="currentColor"/></svg> Assistir ao trecho</span>
          <Image src="/mascote/polvo.svg" width={380} height={310} unoptimized alt=""/>
        </button>
      </div>
      <dialog ref={player} className={css.player} aria-label="Trecho da coletiva no G20"
        onClose={() => setPlaying(false)}>
        <form method="dialog"><button type="submit">Fechar vídeo ×</button></form>
        {playing && (
          <iframe src={`https://www.youtube-nocookie.com/embed/${clip}?autoplay=1&playsinline=1`}
            title="Lula fala sobre uma inteligência artificial popular no G20"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin" />
        )}
      </dialog>
    </>
  );
}
