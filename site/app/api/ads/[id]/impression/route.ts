import { buildBackendHeaders, getBackendBaseUrl } from "../../../../../src/lib/server/backend";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!/^\d+$/.test(id)) {
    return Response.json({ recorded: false }, { status: 400 });
  }

  const baseUrl = getBackendBaseUrl();
  if (!baseUrl) {
    return Response.json({ recorded: false }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    const upstream = await fetch(`${baseUrl}/v1/ads/${id}/impression`, {
      method: "POST",
      headers: buildBackendHeaders(request),
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(4000)]),
    });
    const body = await upstream.json().catch(() => ({ recorded: false }));
    return Response.json(body, {
      status: upstream.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json({ recorded: false }, { status: 503 });
  }
}
