import { connection } from "next/server";
import { chatEnabled } from "../../availability";
import {
  buildBackendHeaders,
  getBackendBaseUrl,
  resolveSignedFingerprint,
} from "../../../src/lib/server/backend";

export async function GET(request: Request) {
  await connection();
  const { fingerprint, setCookieHeader } = resolveSignedFingerprint(request);
  const responseHeaders = new Headers({ "Cache-Control": "no-store" });
  if (setCookieHeader) responseHeaders.set("Set-Cookie", setCookieHeader);

  const baseUrl = getBackendBaseUrl();
  if (!baseUrl) {
    return Response.json(
      { chatEnabled: chatEnabled(), preview: true, vpnDetected: false },
      { headers: responseHeaders },
    );
  }

  try {
    const upstream = await fetch(`${baseUrl}/v1/status`, {
      method: "GET",
      headers: buildBackendHeaders(request, undefined, fingerprint),
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(5000)]),
    });

    if (!upstream.ok) {
      return Response.json(
        { chatEnabled: false, gpuStatus: "error", vpnDetected: false },
        { headers: responseHeaders },
      );
    }

    const data = await upstream.json();
    return Response.json(data, { headers: responseHeaders });
  } catch {
    return Response.json(
      { chatEnabled: false, gpuStatus: "error", vpnDetected: false },
      { headers: responseHeaders },
    );
  }
}
