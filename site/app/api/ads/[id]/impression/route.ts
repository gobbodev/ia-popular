import { callBackend, hasBackend, noStore } from "../../../../../src/lib/server/backend";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return Response.json({ recorded: false }, { status: 400 });
  if (!hasBackend()) return Response.json({ recorded: false }, { headers: noStore });

  try {
    const upstream = await callBackend(request, `/v1/ads/${id}/impression`, { method: "POST", timeoutMs: 4000 });
    const body = await upstream.json().catch(() => ({ recorded: false }));
    return Response.json(body, { status: upstream.status, headers: noStore });
  } catch {
    return Response.json({ recorded: false }, { status: 503 });
  }
}
