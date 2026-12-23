import { connection } from "next/server";
import { callBackend, hasBackend, noStore, resolveSignedFingerprint } from "../../../src/lib/server/backend";
import { chatEnabled } from "../../availability";

const UNAVAILABLE = { chatEnabled: false, gpuStatus: "error", canWake: false, vpnDetected: false };

async function readStatus(request: Request, fingerprint: string) {
  if (!hasBackend()) return { chatEnabled: chatEnabled(), preview: true, canWake: false, vpnDetected: false };
  try {
    const upstream = await callBackend(request, "/v1/status", { timeoutMs: 5000, visitor: { fingerprint } });
    return upstream.ok ? await upstream.json() : UNAVAILABLE;
  } catch {
    return UNAVAILABLE;
  }
}

export async function GET(request: Request) {
  await connection();
  const { fingerprint, setCookieHeader } = resolveSignedFingerprint(request);
  const headers = new Headers(noStore);
  if (setCookieHeader) headers.set("Set-Cookie", setCookieHeader);
  return Response.json(await readStatus(request, fingerprint), { headers });
}
