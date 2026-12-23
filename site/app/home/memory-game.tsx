"use client";

import { useState } from "react";
import { scores } from "../score";
import { useTaxado } from "../taxado";
import { BrandMark } from "./art";
import { CardArt } from "./memory-cards";
import { MemoryChart } from "./memory-chart";
import css from "./memory-game.module.css";
import { advance, CARDS, choose, hitsOf, isCorrect, NEW_GAME, PHASES, stepOf, type Game } from "./memory-rules";
import section from "./section.module.css";

const reveal = ({ target, sequence }: Game) => `A ${target + 1}ª carta era ${sequence[target]}.`;
const lastScore = scores.length - 1;

function Start() {
  return (
    <>
      <BrandMark />
      <strong>De olho na sequência!</strong>
      <small>Memorize a ordem das cartas. A cada fase, o Polvo sorteia uma posição.</small>
    </>
  );
}

function Result({ game }: { game: Game }) {
  const { mistakes } = game;
  const hits = hitsOf(game);
  return (
    <div className={css.result}>
      <strong>Seu QI no jogo</strong>
      <span>{scores[Math.min(mistakes, lastScore)]} <small>pontos</small></span>
      <b>{hits} {hits === 1 ? "acerto" : "acertos"} · {mistakes} {mistakes === 1 ? "erro" : "erros"}</b>
      <small>{isCorrect(game) ? "Acertou a última!" : "Errou a última."} {reveal(game)}</small>
    </div>
  );
}

function Table({ game }: { game: Game }) {
  const { sequence, index, target } = game;
  switch (stepOf(game)) {
    case "start": return <Start />;
    case "showing": return <><CardArt card={sequence[index]} /><strong>{index + 1}/{sequence.length} · {sequence[index]}</strong></>;
    case "asking": return <strong>Qual era a {target + 1}ª carta?</strong>;
    case "answered": return <><CardArt card={sequence[target]} /><strong>{isCorrect(game) ? "Acertou!" : "Quase!"} {reveal(game)}</strong></>;
    case "finished": return <Result game={game} />;
  }
}

/**
 * O botao clicado some entre a pergunta e a resposta. Sem isto, quem usa teclado
 * voltaria ao comeco da pagina. Fora do componente, para rodar so quando o elemento nasce.
 */
const focusOnMount = (element: HTMLElement | null) => element?.focus({ preventScroll: true });

function actionLabel(game: Game) {
  switch (stepOf(game)) {
    case "start": return "Jogar";
    case "finished": return "Jogar de novo";
    case "answered": return "Próxima fase";
    default: return game.index + 1 === game.sequence.length ? "Responder" : "Próxima carta";
  }
}

export default function MemoryGame() {
  const taxado = useTaxado();
  const [game, setGame] = useState(NEW_GAME);
  const step = stepOf(game);
  const finished = step === "finished";

  return (
    <section id="evolucao" className={`${section.shell} ${section.spread}`}>
      <div className={css.about}>
        <p className={section.kicker}><span>03</span> Jogo da memória</p>
        <h2>
          A IA <em>viajoouu?<svg aria-hidden="true" viewBox="0 0 200 16" preserveAspectRatio="none">
            <path d="M1 11Q79 -4 200 3L193 10Q95 6 4 16Z" fill="var(--sun)" />
          </svg></em>
        </h2>
        <p className={section.text}>Você pede uma receita sem leite. Muitas mensagens depois, a IA sugere um pudim de leite. O que aconteceu?</p>
        <p className={section.text}>Quanto mais a conversa cresce, mais contexto a IA precisa consultar. Ela pode deixar passar uma instrução no meio do papo e dar uma resposta menos precisa.</p>
        <p className={section.text}><strong>E não é só a IA que esquece, não.</strong> Duvida? Clique em <strong>Jogar</strong> e teste sua memória.</p>
        <small className={css.source}>Na IA, esse efeito varia conforme o modelo, a tarefa e a posição da informação. <a href="https://aclanthology.org/2024.tacl-1.9/" target="_blank" rel="noreferrer">Liu et al., <i>Lost in the Middle</i> (TACL, 2024)</a></small>
        <MemoryChart progress={taxado ? lastScore : Math.min(game.mistakes, lastScore)} />
      </div>
      <div className={css.game}>
        <div className={css.status}>
          <strong>{finished ? "Fim de jogo" : `Fase ${game.phase + 1} de ${PHASES.length}`}</strong>
          <span>{finished ? `${PHASES.length} fases completas` : `Acertos · ${hitsOf(game)}/${PHASES.length}`}</span>
        </div>
        <div aria-live="polite" aria-atomic="true" className={css.table}><Table game={game} /></div>
        <div className={css.actions}>
          {step === "asking" ? (
            <div className={css.deck} role="group" aria-label="Escolha a carta" tabIndex={-1} ref={focusOnMount}>
              {CARDS.map(card => (
                <button key={card} type="button" className={css.card} aria-label={card} onClick={() => setGame(choose(game, card))}>
                  <CardArt card={card} />
                </button>
              ))}
            </div>
          ) : (
            // "Jogar" ja nasce com a pagina e nao pode puxar o foco.
            <button key={step === "start" ? "start" : "next"} ref={step === "start" ? undefined : focusOnMount}
              type="button" className={css.next} onClick={() => setGame(advance(game))}>
              {actionLabel(game)}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
