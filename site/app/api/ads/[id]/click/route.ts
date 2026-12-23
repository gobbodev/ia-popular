import { connection } from "next/server";
import { callBackend, hasBackend, noStore } from "../../../../../src/lib/server/backend";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!/^\d+$/.test(id)) return new Response("Campanha inválida.", { status: 400 });
  if (!hasBackend()) return new Response("Campanha não encontrada.", { status: 404 });

  try {
    const upstream = await callBackend(request, `/v1/ads/${id}/click`, { redirect: "manual", timeoutMs: 4000 });
    const location = upstream.headers.get("location");
    if (location && upstream.status >= 300 && upstream.status < 400) return Response.redirect(location, 302);
    return new Response(await upstream.text(), { status: upstream.status, headers: noStore });
  } catch {
    return new Response("Serviço temporariamente indisponível.", { status: 503 });
  }
}
