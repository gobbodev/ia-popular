import { connection } from "next/server";
import { callBackend, hasBackend, noStore } from "../../../src/lib/server/backend";

const unavailable = (status: number) =>
  Response.json({ code: "CONTRACT_UNAVAILABLE" }, { status, headers: noStore });

/**
 * Repassa o contrato publico da API em execucao, para a pipeline comparar com `openapi.public.json`
 * sem conhecer o endereco da API.
 */
export async function GET(request: Request) {
  await connection();
  if (!hasBackend()) return unavailable(404);
  try {
    const upstream = await callBackend(request, "/v1/contract", { timeoutMs: 5000 });
    if (!upstream.ok) return unavailable(502);
    return Response.json(await upstream.json(), {
      headers: { "Cache-Control": "public, max-age=0, s-maxage=60" },
    });
  } catch {
    return unavailable(502);
  }
}
