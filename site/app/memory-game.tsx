"use client";

import { useTaxado } from "./taxado";
import { scores } from "./score";
import Image from "next/image";
import { useState } from "react";
import { BrandMark } from "./home-art";

const cards = ["Polvo", "Chapéu", "Brasil", "Polvo", "Chapéu", "Brasil"] as const;
type Face = (typeof cards)[number];

function shuffle() {
  const deck = [...cards];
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
        aria-label={`QI do Polvo. Início em 100, placar atual de ${score}, meta de 83 pontos.`}>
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
            {(i===0 || i===3) && <text y="34" fontSize="18" fill="var(--dim)">{i===0?"Início":"Meta"}</text>}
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
  const [hits, setHits] = useState(0);
  const showing = index < deck.length;
  const finished = !!answer && round === 2;
  function start(next: number) {
    setDeck([...shuffle(), ...shuffle()].slice(0, 3 + next * 2));
    setRound(next);
    setIndex(0);
    setTarget(Math.floor(Math.random() * (next + 1)));
    setAnswer(undefined);
    if (!next) setHits(0);
  }
  return (
    <section id="evolucao" className="shell spread">
      <div>
        <p className="kicker"><span>03</span> Jogo da memória</p>
        <h2>A IA <em>perdeu o fio?</em></h2>
        <p>Você pede uma receita sem leite. Muitas mensagens depois, a IA sugere um pudim de leite. O que aconteceu?</p>
        <p>Quanto mais a conversa cresce, mais contexto a IA precisa consultar. Ela pode deixar passar uma instrução no meio do papo e dar uma resposta menos precisa.</p>
        <p><strong>Agora é sua vez.</strong> Memorize 3, depois 5 e por fim 7 cartas. A cada rodada, o Polvo vai perguntar por uma das primeiras.</p>
        <small className="memorySource">Na IA, esse efeito varia conforme o modelo, a tarefa e a posição da informação. <a href="https://aclanthology.org/2024.tacl-1.9/" target="_blank" rel="noreferrer">Liu et al., <i>Lost in the Middle</i> (TACL, 2024)</a></small>
        <Score progress={taxado ? 3 : round + Number(!!answer)}/>
      </div>
      <div className="game recall">
        <div className="game-status"><strong>Rodada {round+1} de 3</strong><span>Acertos · {hits}/3</span></div>
        <div aria-live="polite" className="clue">
          {!deck.length ? <><BrandMark/><strong>De olho nas primeiras cartas!</strong></> :
            showing ? <><CardArt face={deck[index]}/><strong>{index+1}/{deck.length} · {deck[index]}</strong></> :
            answer ? <><CardArt face={deck[target]}/><strong>{answer === deck[target] ? "Acertou!" : "Quase!"} Era {deck[target]}.</strong></> :
            <strong>Qual era a {target+1}ª carta?</strong>}
        </div>
        <div className="recall-actions">
          {deck.length > 0 && !showing && !answer ?
            <div className="deck">{cards.slice(0,3).map(face =>
              <button key={face} className="tile" data-shown="true" aria-label={face} onClick={() => {
                setAnswer(face);
                if (face === deck[target]) setHits(hits+1);
              }}><CardArt face={face}/></button>)}</div> :
            <button className="recallNext" onClick={() => showing ? setIndex(index+1) : start(finished || !deck.length ? 0 : round+1)}>
              {!deck.length ? "Começar" : finished ? "Jogar de novo" : answer ? "Próxima rodada" : index+1 === deck.length ? "Responder" : "Próxima carta"}
            </button>}
        </div>
      </div>
    </section>
  );
}
