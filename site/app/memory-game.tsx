"use client";

import { useTaxado } from "./taxado";
import { scores } from "./score";
import Image from "next/image";
import { useState } from "react";
import { BrandMark } from "./home-art";

const cards = ["Polvo", "Chapéu", "Brasil"] as const;
const lengths = [3, 4, 5, 6, 7] as const;
type Face = (typeof cards)[number];

function shuffle(size: number) {
  const deck = [...cards];
  while (deck.length < size) deck.push(cards[Math.floor(Math.random() * cards.length)]);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function CardArt({ face }: { face: Face }) {
  if (face === "Polvo") {
    return <Image src="/mascote/polvo.svg" width={100} height={82} alt="" unoptimized />;
  }
  if (face === "Chapéu") {
    return (
      <svg viewBox="0 0 120 90" aria-hidden="true" fill="#f8de9d" stroke="#19161b" strokeWidth="3">
        <g transform="rotate(-12 60 45)">
          <ellipse cx="60" cy="60" rx="54" ry="15" fill="#c59861"/>
          <path d="M23 54Q30 15 49 11L74 12Q91 19 96 55Z"/>
          <path d="M26 40Q60 32 93 41L96 55L24 54Z" fill="#19161b"/>
          <path d="M6 59Q8 44 60 46T114 59Q60 53 6 59Z"/>
          <path d="M39 29l9-7 6 3 7-4m6 4 4-2 9 6" stroke="#b4884e" strokeWidth="2" fill="none"/>
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 90" aria-hidden="true">
      <rect x="7" y="9" width="106" height="72" rx="8" fill="#00844c"/>
      <path d="M15 45L60 15L105 45L60 75Z" fill="#ffdf00"/>
      <circle cx="60" cy="45" r="17" fill="#1845a8"/>
      <path d="M43 40q21 0 31 14" fill="none" stroke="white" strokeWidth="4"/>
    </svg>
  );
}

const steps = [[45,46], [169,78], [295,110], [419,142]] as const;

function Score({ progress }: { progress: number }) {
  const score = scores[progress];
  return (
    <figure className="chart-wrap">
      <figcaption>QI do Polvo <strong>{score} pontos</strong></figcaption>
      <svg className="chart" viewBox="0 0 490 190" role="img"
        aria-label={`QI do Polvo. Início em 100 pontos. Placar atual de ${score} pontos.`}>
        <defs>
          <linearGradient id="tide" x2="0" y2="1">
            <stop stopColor="var(--hill)" stopOpacity=".35" />
            <stop offset="1" stopColor="var(--hill)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M12 46H472M12 78H472M12 110H472M12 142H472" stroke="var(--line)" strokeDasharray="3 6"/>
        <path d="M45 46C112 46 106 78 169 78S232 110 295 110S356 142 419 142V176H45Z" fill="url(#tide)"/>
        <path d="M45 46C112 46 106 78 169 78S232 110 295 110S356 142 419 142" stroke="var(--blue)" strokeWidth="4" strokeDasharray="6 9" strokeLinecap="round" fill="none"/>
        {steps.map(([x,y],i) => (
          <g key={x} transform={`translate(${x} ${y})`} textAnchor="middle">
            <circle r="8" fill={i <= progress ? "var(--accent)" : "var(--panel)"} stroke="var(--accent)" strokeWidth="3"/>
            <text x={i===3?-20:0} y="-18" fontSize="26" fontWeight="800" fill="var(--ink)">{scores[i]}</text>
          </g>
        ))}
        <g transform="translate(419 142)">
          <path d="M0 0V-90" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round"/>
          <path d="M2-87Q17-94 32-87T63-88V-45Q48-38 32-45T2-45Z" fill="#00884a"/>
          <path d="M6-67L33-81L59-62L33-50Z" fill="#ffdf00"/>
          <circle cx="33" cy="-65" r="10.5" fill="#1746a5"/>
          <path d="M23-69Q34-68 42-59" fill="none" stroke="white" strokeWidth="2.4"/>
          <circle cy="-92" r="4" fill="var(--sun)" stroke="var(--ink)" strokeWidth="2"/>
        </g>
        <g className="marker" style={{transform: `translate(${steps[progress][0]}px, ${steps[progress][1]}px)`}}>
          <circle r="15" fill="var(--sun)" stroke="var(--ink)" strokeWidth="3"/>
          <path d="M-6 3Q0 11 6 3" stroke="#123b30" fill="none" strokeWidth="2.5" strokeLinecap="round"/>
          <circle cx="-5" cy="-3" r="2"/><circle cx="5" cy="-3" r="2"/>
        </g>
      </svg>
    </figure>
  );
}

export default function MemoryGame() {
  const taxado = useTaxado();
  const [round, setRound] = useState(0);
  const [deck, setDeck] = useState<Face[]>([]);
  const [index, setIndex] = useState(0);
  const [target, setTarget] = useState(0);
  const [answer, setAnswer] = useState<Face>();
  const [mistakes, setMistakes] = useState(0);
  const showing = index < deck.length;
  const answered = answer !== undefined;
  const finished = answered && round === lengths.length - 1;
  const hits = round + Number(answered) - mistakes;
  const progress = Math.min(mistakes, scores.length - 1);
  const correct = answer === deck[target];
  const reveal = answered ? `A ${target + 1}ª carta era ${deck[target]}.` : "";

  function start(next: number) {
    const sequence = shuffle(lengths[next]);
    setDeck(sequence);
    setRound(next);
    setIndex(0);
    setTarget(Math.floor(Math.random() * sequence.length));
    setAnswer(undefined);
    if (next === 0) setMistakes(0);
  }

  function advance() {
    if (showing) setIndex(index + 1);
    else start(finished || !deck.length ? 0 : round + 1);
  }

  function actionLabel() {
    if (!deck.length) return "Jogar";
    if (finished) return "Jogar de novo";
    if (answered) return "Próxima fase";
    return index + 1 === deck.length ? "Responder" : "Próxima carta";
  }

  function choose(face: Face) {
    setAnswer(face);
    if (face !== deck[target]) setMistakes(mistakes + 1);
  }

  return (
    <section id="evolucao" className="shell spread">
      <div>
        <p className="kicker"><span>03</span> Jogo da memória</p>
        <h2>
          A IA <em>viajoouu?<svg aria-hidden="true" viewBox="0 0 200 16" preserveAspectRatio="none">
            <path d="M1 11Q79 -4 200 3L193 10Q95 6 4 16Z" fill="var(--sun)" />
          </svg></em>
        </h2>
        <p>Você pede uma receita sem leite. Muitas mensagens depois, a IA sugere um pudim de leite. O que aconteceu?</p>
        <p>Quanto mais a conversa cresce, mais contexto a IA precisa consultar. Ela pode deixar passar uma instrução no meio do papo e dar uma resposta menos precisa.</p>
        <p><strong>E não é só a IA que esquece, não.</strong> Duvida? Clique em <strong>Jogar</strong> e teste sua memória.</p>
        <small className="memorySource">Na IA, esse efeito varia conforme o modelo, a tarefa e a posição da informação. <a href="https://aclanthology.org/2024.tacl-1.9/" target="_blank" rel="noreferrer">Liu et al., <i>Lost in the Middle</i> (TACL, 2024)</a></small>
        <Score progress={taxado ? scores.length - 1 : progress} />
      </div>
      <div className="game recall">
        <div className="game-status">
          <strong>{finished ? "Fim de jogo" : `Fase ${round + 1} de ${lengths.length}`}</strong>
          <span>{finished ? `${lengths.length} fases completas` : `Acertos · ${hits}/${lengths.length}`}</span>
        </div>
        <div aria-live="polite" aria-atomic="true" className="clue">
          {finished ? (
            <div className="memory-result">
              <strong>Seu QI no jogo</strong>
              <span>{scores[progress]} <small>pontos</small></span>
              <b>{hits} {hits === 1 ? "acerto" : "acertos"} · {mistakes} {mistakes === 1 ? "erro" : "erros"}</b>
              <small>{correct ? "Acertou a última!" : "Errou a última."} {reveal}</small>
            </div>
          ) : !deck.length ? (
            <>
              <BrandMark />
              <strong>De olho na sequência!</strong>
              <small>Memorize a ordem das cartas. A cada fase, o Polvo sorteia uma posição.</small>
            </>
          ) : showing ? (
            <><CardArt face={deck[index]} /><strong>{index + 1}/{deck.length} · {deck[index]}</strong></>
          ) : answered ? (
            <><CardArt face={deck[target]} /><strong>{correct ? "Acertou!" : "Quase!"} {reveal}</strong></>
          ) : (
            <strong>Qual era a {target + 1}ª carta?</strong>
          )}
        </div>
        <div className="recall-actions">
          {deck.length > 0 && !showing && !answered ? (
            <div className="deck">
              {cards.map(face => (
                <button key={face} type="button" className="tile" data-shown="true" aria-label={face} onClick={() => choose(face)}>
                  <CardArt face={face} />
                </button>
              ))}
            </div>
          ) : (
            <button type="button" className="recallNext" onClick={advance}>{actionLabel()}</button>
          )}
        </div>
      </div>
    </section>
  );
}
