import assert from "node:assert/strict";
import { test } from "node:test";
import { advance, CARDS, choose, hitsOf, NEW_GAME, PHASES, stepOf } from "../app/home/memory-rules.ts";

const showAll = (game) => {
  while (stepOf(game) === "showing") game = advance(game);
  return game;
};
const answer = (game, right) => {
  const expected = game.sequence[game.target];
  return choose(game, right ? expected : CARDS.find((card) => card !== expected));
};

test("cada fase mostra mais cartas, sempre com as tres presentes", () => {
  let game = advance(NEW_GAME);
  for (const [phase, size] of PHASES.entries()) {
    assert.equal(game.phase, phase);
    assert.equal(game.sequence.length, size);
    assert.deepEqual(new Set(game.sequence), new Set(CARDS));
    assert.ok(game.target >= 0 && game.target < size);
    game = answer(showAll(game), true);
    if (phase < PHASES.length - 1) game = advance(game);
  }
  assert.equal(stepOf(game), "finished");
  assert.equal(hitsOf(game), PHASES.length);
  assert.equal(game.mistakes, 0);
});

test("o sorteio alcanca a primeira e a ultima posicao", () => {
  assert.equal(advance(NEW_GAME, () => 0).target, 0);
  assert.equal(advance(NEW_GAME, () => 0.999).target, PHASES[0] - 1);
});

test("erro conta uma vez, passa de fase e zera so em outra partida", () => {
  let game = answer(showAll(advance(NEW_GAME)), false);
  assert.equal(game.mistakes, 1);
  assert.equal(hitsOf(game), 0);
  assert.equal(choose(game, "Polvo"), game, "responder de novo nao muda nada");

  game = advance(game);
  assert.equal(game.phase, 1);
  assert.equal(game.mistakes, 1);

  while (stepOf(game) !== "finished") game = stepOf(game) === "asking" ? answer(game, true) : advance(game);
  assert.equal(hitsOf(game), 4);
  assert.deepEqual([advance(game).phase, advance(game).mistakes], [0, 0]);
});

test("nao da para responder antes de ver todas as cartas", () => {
  const game = advance(NEW_GAME);
  assert.equal(choose(game, "Polvo"), game);
});
