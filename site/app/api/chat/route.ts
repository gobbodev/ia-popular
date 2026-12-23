import { callBackend, hasBackend, noStore, resolveSignedFingerprint } from "../../../src/lib/server/backend";
import { demoReply } from "./demo";

// Ate 120 s na fila e 60 s de resposta, com folga.
export const maxDuration = 200;

const MAX_BODY_BYTES = 524_288;
// O que a resposta da API leva ate o navegador; o resto fica no servidor.
const FORWARDED = ["Content-Type", "X-Vercel-AI-UI-Message-Stream", "Retry-After"];

const tooLarge = () =>
  Response.json({ code: "PAYLOAD_TOO_LARGE", message: "Requisição muito grande." }, { status: 413 });

/** Repassa a conversa para a API e devolve a resposta aos poucos, conforme ela chega. */
export async function POST(request: Request) {
  if (!hasBackend()) return demoReply(request);

  // O cabecalho evita ler um corpo enorme, mas pode mentir: o tamanho real e conferido depois.
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return tooLarge();
  const body = await request.text();
  if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) return tooLarge();

  const { fingerprint, setCookieHeader, isNew } = resolveSignedFingerprint(request);
  const cookie: Record<string, string> = setCookieHeader ? { "Set-Cookie": setCookieHeader } : {};

  let upstream: Response;
  try {
    upstream = await callBackend(request, "/v1/chat/stream", { method: "POST", body, visitor: { fingerprint, isNew } });
  } catch {
    return Response.json(
      { code: "BACKEND_UNAVAILABLE", message: "O Polvo ta tirando uma soneca. Volta ja que ele acorda!" },
      { status: 503, headers: { ...noStore, ...cookie } },
    );
  }

  const headers = new Headers({ "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no", ...cookie });
  for (const name of FORWARDED) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}
