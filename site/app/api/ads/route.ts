import { connection } from "next/server";
import { buildBackendHeaders, getBackendBaseUrl } from "../../../src/lib/server/backend";

export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const page = url.searchParams.get("page") ?? "home";
  const device = url.searchParams.get("device") ?? "desktop";
  const slotKey = `${page}_${device}`;

  const baseUrl = getBackendBaseUrl();
  if (!baseUrl) {
    return Response.json(
      { slotKey, enabled: false, provider: "off", adUnitId: null, campaign: null },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const query = new URLSearchParams({ page, device }).toString();
    const upstream = await fetch(`${baseUrl}/v1/ads?${query}`, {
      method: "GET",
      headers: buildBackendHeaders(request),
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(4000)]),
    });
    if (!upstream.ok) {
      return Response.json(
        { slotKey, enabled: false, provider: "off", adUnitId: null, campaign: null },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const data = await upstream.json();
    // Reescreve o clickPath para a rota interna do BFF, mantendo o backend oculto do navegador.
    if (data?.campaign && typeof data.campaign.id === "number") {
      data.campaign.clickPath = `/api/ads/${data.campaign.id}/click`;
    }
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json(
      { slotKey, enabled: false, provider: "off", adUnitId: null, campaign: null },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
}
