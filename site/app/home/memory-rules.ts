/** Regra do jogo da memoria, sem tela. Cada funcao devolve um jogo novo. */

export const CARDS = ["Polvo", "Chapéu", "Brasil"] as const;
export type Card = (typeof CARDS)[number];

/** Quantas cartas cada fase mostra. */
export const PHASES = [3, 4, 5, 6, 7] as const;

export type Game = {
  phase: number;
  /** Vazia antes da primeira partida. */
  sequence: Card[];
  /** Carta na mesa. Depois da ultima, vem a pergunta. */
  index: number;
  /** Posicao sorteada para a pergunta. */
  target: number;
  answer?: Card;
  mistakes: number;
};

export const NEW_GAME: Game = { phase: 0, sequence: [], index: 0, target: 0, mistakes: 0 };

type Random = () => number;
const pick = (size: number, random: Random) => Math.floor(random() * size);

/** Todas as cartas aparecem ao menos uma vez; o resto e sorteado. */
function deal(size: number, random: Random): Card[] {
  const sequence: Card[] = [...CARDS];
  while (sequence.length < size) sequence.push(CARDS[pick(CARDS.length, random)]);
  for (let i = sequence.length - 1; i > 0; i--) {
    const j = pick(i + 1, random);
    [sequence[i], sequence[j]] = [sequence[j], sequence[i]];
  }
  return sequence;
}

function startPhase(phase: number, mistakes: number, random: Random): Game {
  const sequence = deal(PHASES[phase], random);
  return { phase, sequence, index: 0, target: pick(sequence.length, random), mistakes };
}

export type Step = "start" | "showing" | "asking" | "answered" | "finished";

export function stepOf({ phase, sequence, index, answer }: Game): Step {
  if (sequence.length === 0) return "start";
  if (index < sequence.length) return "showing";
  if (answer === undefined) return "asking";
  return phase === PHASES.length - 1 ? "finished" : "answered";
}

/** Botao principal: proxima carta, proxima fase ou outra partida. */
export function advance(game: Game, random: Random = Math.random): Game {
  switch (stepOf(game)) {
    case "showing": return { ...game, index: game.index + 1 };
    case "asking": return game;
    case "answered": return startPhase(game.phase + 1, game.mistakes, random);
    default: return startPhase(0, 0, random);
  }
}

export const isCorrect = (game: Game) => game.answer === game.sequence[game.target];

export function choose(game: Game, answer: Card): Game {
  if (stepOf(game) !== "asking") return game;
  const next = { ...game, answer };
  return isCorrect(next) ? next : { ...next, mistakes: game.mistakes + 1 };
}

export const hitsOf = (game: Game) => game.phase + (game.answer === undefined ? 0 : 1) - game.mistakes;
