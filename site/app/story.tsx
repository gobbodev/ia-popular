"use client";

import Image from "next/image";
import { useId, useRef, useState, type ReactNode } from "react";

const clip = "z5sLP7tX-xc";

function Question({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <div className="question">
      <button type="button" aria-expanded={open} aria-controls={id}
        onClick={() => setOpen(value => !value)}>
        {title}
      </button>
      <div className="answer" id={id} inert={!open}>
        <div>{children}</div>
      </div>
    </div>
  );
}

import MemoryGame from "./memory-game";

export default function Story() {
  const player = useRef<HTMLDialogElement>(null);
  const [playing, setPlaying] = useState(false);
  return (
    <>
      <section id="inspiracao" className="shell spread">
        <div>
          <p className="kicker"><span>01</span> A inspiração</p>
          <h2>Do povo <em>pro Polvo.</em></h2>
          <p>A inspiração veio de um vídeo do presidente Lula na coletiva do G20. A gente colocou um “L” no meio do povo e a ideia ganhou oito braços.</p>
          <div className="sources">
            <a href={`https://www.youtube.com/watch?v=${clip}`} target="_blank" rel="noreferrer">Ver trecho no YouTube ↗</a>
            <a href="https://www.youtube.com/watch?v=DKdKYHdMUOo" target="_blank" rel="noreferrer">Coletiva completa · Canal Gov ↗</a>
          </div>
        </div>
        <div className="film">
            <button type="button" className="poster" onClick={() => { setPlaying(true); player.current?.showModal(); }} aria-label="Assistir ao trecho de Lula sobre inteligência artificial no G20">
              <span className="poster-label">G20 · MIAMI</span>
              <b>“Nóis quer,<br/>nóis vai”</b>
              <span className="play"><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 2L18 10L4 18Z" fill="currentColor"/></svg> Assistir ao trecho</span>
              <Image src="/mascote/polvo.svg" width={380} height={310} unoptimized alt=""/>
            </button>
        </div>
        <dialog ref={player} className="player" aria-label="Trecho da coletiva no G20"
          onClose={() => setPlaying(false)}>
          <form method="dialog"><button type="submit">Fechar vídeo ×</button></form>
          {playing && (
            <iframe src={`https://www.youtube-nocookie.com/embed/${clip}?autoplay=1&playsinline=1`}
              title="Lula fala sobre uma inteligência artificial popular no G20"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin" />
          )}
        </dialog>
      </section>
      <section id="personagem" className="shell spread">
        <div>
          <p className="kicker"><span>02</span> Ficha do personagem</p>
          <h2>Quem é <em>esse cara?</em></h2>
          <p>Ele mora no fundo do mar, dorme de chapéu e guarda um segredo bem em cima da sobrancelha.</p>
        </div>
        <div className="questions">
          <Question title="Quem é Letícia?">
            <p>O amor da vida do Polvo. Ela pediu uma prova de amor. Ele levou ao pé da letra e voltou com o nome tatuado na testa.</p>
          </Question>
          <Question title="E o palhacinho no tentáculo?">
            <p>O tatuador pediu pra ele escolher um braço. Foi a parte mais demorada.</p>
          </Question>
          <Question title="Como se acorda um polvo?">
            <p>Com uma picanha certeira no chapéu. Mande a primeira mensagem no chat pra ver o susto.</p>
          </Question>
        </div>
      </section>
      <MemoryGame />
      <section id="experimento" className="shell spread" aria-labelledby="test-title">
        <div>
          <p className="kicker"><span>04</span> Bastidores · Avaliação técnica</p>
          <h2 id="test-title">O que mudou <em>com o treino?</em></h2>
          <p>O primeiro treino local já rodou. Agora vamos comparar as respostas a uma mesma série de perguntas e avaliar os acertos e o jeito de falar separadamente.</p>
        </div>
        <div className="comparison">
          <div aria-label="Três versões em comparação"><b>A</b> vs. <b>B</b> vs. <b>C</b></div>
          <strong>0 instruções de sistema</strong>
          <p>As três versões recebem a pergunta sem um <em>system prompt</em> que ensine o Polvo a falar.</p>
          <small>Resultados ainda não publicados</small>
        </div>
      </section>
    </>
  );
}
