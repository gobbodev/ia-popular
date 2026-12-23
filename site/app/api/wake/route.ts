import { callBackend, hasBackend, noStore, resolveSignedFingerprint } from "../../../src/lib/server/backend";

const FORWARDED = ["Retry-After"];

export async function POST(request: Request) {
  const { fingerprint, setCookieHeader, isNew } = resolveSignedFingerprint(request);
  const headers = new Headers(noStore);
  if (setCookieHeader) headers.set("Set-Cookie", setCookieHeader);

  if (!hasBackend()) {
    return Response.json(
      { gpuStatus: "ready", chatEnabled: true, message: "Modo de prévia pronto." },
      { headers },
    );
  }

  try {
    const upstream = await callBackend(request, "/v1/gpu/wake", {
      method: "POST",
      timeoutMs: 15_000,
      visitor: { fingerprint, isNew },
    });
    for (const name of FORWARDED) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    const text = await upstream.text();
    headers.set("Content-Type", upstream.headers.get("content-type") ?? "application/json");
    return new Response(text, { status: upstream.status, headers });
  } catch {
    return Response.json(
      {
        code: "BACKEND_UNAVAILABLE",
        message: "Não foi possível acordar o Polvo agora. Tente de novo em alguns instantes.",
      },
      { status: 503, headers },
    );
  }
}
