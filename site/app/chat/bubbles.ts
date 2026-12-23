export type PolvoBubble =
  | { kind: "text"; content: string }
  | { kind: "code"; language: string; content: string; closed: boolean };

/**
 * Segmenta uma resposta do Polvo em baloes sequenciais de chat usando `\n`
 * fora de blocos de codigo cercados (```...```).
 *
 * - Respostas sem `\n` retornam um unico balao de texto (retrocompativel).
 * - Blocos cercados (completos ou ainda abertos durante streaming SSE) ficam
 *   inteiros em um unico bloco de codigo, preservando indentacao e quebras.
 */
export function splitPolvoBubbles(rawText: string): PolvoBubble[] {
  if (!rawText) return [];

  const normalized = rawText.replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  const bubbles: PolvoBubble[] = [];

  let inCode = false;
  let codeLanguage = "";
  let codeLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();

    if (!inCode) {
      if (trimmed.startsWith("```")) {
        const afterFence = trimmed.slice(3).trim();
        // Caso raro de cerca abrindo e fechando na mesma linha (ex.: ```python x = 1```)
        if (afterFence.endsWith("```") && afterFence.length > 3) {
          const inner = afterFence.slice(0, -3).trim();
          if (inner) {
            bubbles.push({ kind: "code", language: "", content: inner, closed: true });
          }
        } else {
          inCode = true;
          codeLanguage = afterFence;
          codeLines = [];
        }
        continue;
      }

      if (trimmed.length > 0) {
        bubbles.push({ kind: "text", content: trimmed });
      }
    } else {
      if (trimmed.startsWith("```")) {
        bubbles.push({
          kind: "code",
          language: codeLanguage,
          content: codeLines.join("\n"),
          closed: true,
        });
        const trailing = trimmed.slice(3).trim();
        if (trailing.length > 0) {
          bubbles.push({ kind: "text", content: trailing });
        }
        inCode = false;
        codeLanguage = "";
        codeLines = [];
      } else {
        codeLines.push(line);
      }
    }
  }

  if (inCode) {
    bubbles.push({
      kind: "code",
      language: codeLanguage,
      content: codeLines.join("\n"),
      closed: false,
    });
  }

  return bubbles;
}
