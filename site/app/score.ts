// Game points for zero, one, two, or at least three mistakes.
export const scores = [100, 94, 88, 83] as const;

/**
 * Curva do QI do Polvo (100 -> 83, Opcao A):
 * - VPN detectada (trava permanente no navegador): 83
 * - 0 -> 800 tokens: cai linearmente 10 pontos (100 -> 90)
 * - 800 -> 4.000 tokens: cai linearmente 6 pontos (90 -> 84)
 * - 4.000 -> 12.999 tokens: segura em 84
 * - >= 13.000 tokens: crava no minimo 83
 */
export function computeOctopusIq(
  usedTokens: number | undefined,
  vpnLocked: boolean,
): { score: number; ratio: number } {
  if (vpnLocked) {
    return { score: 83, ratio: 1 };
  }
  const used = typeof usedTokens === "number" && Number.isFinite(usedTokens) && usedTokens > 0 ? usedTokens : 0;
  let score: number;
  if (used >= 13_000) {
    score = 83;
  } else if (used >= 4_000) {
    score = 84;
  } else if (used >= 800) {
    const progress = (used - 800) / (4_000 - 800);
    score = Math.max(84, 90 - Math.floor(progress * 6));
  } else {
    const progress = used / 800;
    score = Math.max(90, 100 - Math.floor(progress * 10));
  }
  const ratio = Math.min(1, Math.max(0, (100 - score) / 17));
  return { score, ratio };
}
