import { connection } from "next/server";
import { buildBackendHeaders, getBackendBaseUrl } from "../../../src/lib/server/backend";

const unavailable = (status: number) =>
  Response.json({ code: "CONTRACT_UNAVAILABLE" }, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Repassa o contrato publico da API em execucao, para a pipeline comparar com `openapi.public.json`
 * sem conhecer o endereco da API.
 */
export async function GET(request: Request) {
  await connection();
  const baseUrl = getBackendBaseUrl();
  if (!baseUrl) return unavailable(404);

  try {
    const upstream = await fetch(`${baseUrl}/v1/contract`, {
      headers: buildBackendHeaders(request),
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(5000)]),
    });
    if (!upstream.ok) return unavailable(502);
    return Response.json(await upstream.json(), {
      headers: { "Cache-Control": "public, max-age=0, s-maxage=60" },
    });
  } catch {
    return unavailable(502);
  }
}
