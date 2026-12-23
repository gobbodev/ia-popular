import { connection } from "next/server";
import { callBackend, hasBackend, noStore } from "../../../src/lib/server/backend";

async function readAd(request: Request, page: string, device: string) {
  const off = { slotKey: `${page}_${device}`, enabled: false, provider: "off", adUnitId: null, campaign: null };
  if (!hasBackend()) return off;
  try {
    const upstream = await callBackend(request, `/v1/ads?${new URLSearchParams({ page, device })}`, { timeoutMs: 4000 });
    if (!upstream.ok) return off;
    const ad = await upstream.json();
    // O clique passa pela rota do site, para o endereco da API nao chegar ao navegador.
    if (typeof ad?.campaign?.id === "number") ad.campaign.clickPath = `/api/ads/${ad.campaign.id}/click`;
    return ad;
  } catch {
    return off;
  }
}

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const ad = await readAd(request, searchParams.get("page") ?? "home", searchParams.get("device") ?? "desktop");
  return Response.json(ad, { headers: noStore });
}
