import { connection } from "next/server";
import { buildBackendHeaders, getBackendBaseUrl } from "../../../../../src/lib/server/backend";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await context.params;
  if (!/^\d+$/.test(id)) {
    return new Response("Campanha inválida.", { status: 400 });
  }

  const baseUrl = getBackendBaseUrl();
  if (!baseUrl) {
    return new Response("Campanha não encontrada.", { status: 404 });
  }

  try {
    const upstream = await fetch(`${baseUrl}/v1/ads/${id}/click`, {
      method: "GET",
      headers: buildBackendHeaders(request),
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(4000)]),
    });

    const location = upstream.headers.get("location");
    if (location && upstream.status >= 300 && upstream.status < 400) {
      return Response.redirect(location, 302);
    }

    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return new Response("Serviço temporariamente indisponível.", { status: 503 });
  }
}
