import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

/**
 * Utilitarios server-only para comunicacao do BFF Next.js (Vercel) com a API privada.
 * Nenhuma variavel aqui tem prefixo `NEXT_PUBLIC_`: o endereco do backend nunca chega ao navegador.
 */

const FINGERPRINT_COOKIE = "polvo_fp";
const FINGERPRINT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 180 dias

export const noStore = { "Cache-Control": "no-store" };

function getBackendBaseUrl(): string | null {
  const raw = process.env.POLVO_API_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/$/, "");
}

function getSigningSecret(): string {
  const secret =
    process.env.POLVO_INTERNAL_PROXY_SECRET?.trim() ||
    process.env.POLVO_COOKIE_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Missing POLVO_INTERNAL_PROXY_SECRET or POLVO_COOKIE_SECRET in production");
  }
  return "polvo-local-dev-cookie-secret";
}

function signFingerprintId(id: string): string {
  return createHmac("sha256", getSigningSecret()).update(id).digest("base64url").slice(0, 24);
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function parseCookieHeader(cookieHeader: string | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) map.set(key, val);
  }
  return map;
}

interface FingerprintCookieResolution {
  fingerprint: string;
  setCookieHeader: string | null;
  isNew: boolean;
}

/**
 * Le o cookie `HttpOnly` assinado `polvo_fp`. Se ausente ou adulterado, gera um novo ID assinado
 * e devolve o `Set-Cookie` pronto para anexar na resposta do Route Handler.
 */
export function resolveSignedFingerprint(request: Request): FingerprintCookieResolution {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const raw = cookies.get(FINGERPRINT_COOKIE);

  if (raw) {
    const dot = raw.indexOf(".");
    if (dot > 0) {
      const id = raw.slice(0, dot);
      const sig = raw.slice(dot + 1);
      if (/^[a-zA-Z0-9_-]{8,64}$/.test(id) && safeEqual(sig, signFingerprintId(id))) {
        return { fingerprint: id, setCookieHeader: null, isNew: false };
      }
    }
  }

  const id = randomUUID().replace(/-/g, "");
  const value = `${id}.${signFingerprintId(id)}`;
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const setCookieHeader = `${FINGERPRINT_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${FINGERPRINT_MAX_AGE_SECONDS}${secure}`;
  return { fingerprint: id, setCookieHeader, isNew: true };
}

function extractClientIp(request: Request): string | null {
  if (process.env.NODE_ENV !== "production") {
    const devOverride = process.env.POLVO_DEV_CLIENT_IP?.trim();
    if (devOverride) return devOverride;
  }
  // Apenas headers sobrescritos pela borda da Vercel (ignora headers forjaveis pelo cliente).
  const vercelXff = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercelXff) return vercelXff;
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const xff = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (xff) return xff;
  return null;
}

function extractClientAsn(request: Request): string | null {
  const vercelAsn = request.headers.get("x-vercel-ip-as-number")?.trim();
  return vercelAsn || null;
}

function extractClientCountry(request: Request): string | null {
  if (process.env.NODE_ENV !== "production") {
    const devCountry = process.env.POLVO_DEV_CLIENT_COUNTRY?.trim().toUpperCase();
    if (devCountry && /^[A-Z]{2}$/.test(devCountry)) return devCountry;
  }
  const vercelCountry = request.headers.get("x-vercel-ip-country")?.trim().toUpperCase();
  if (vercelCountry && /^[A-Z]{2}$/.test(vercelCountry)) return vercelCountry;
  return null;
}

function extractClientTimezone(request: Request): string | null {
  const tz = request.headers.get("x-vercel-ip-timezone")?.trim();
  return tz && tz.length <= 64 ? tz : null;
}

function buildBackendHeaders(
  request: Request,
  extra?: Record<string, string>,
  fingerprint?: string,
  fpIsNew?: boolean,
): Headers {
  const headers = new Headers(extra);

  const proxySecret = process.env.POLVO_INTERNAL_PROXY_SECRET?.trim();
  if (proxySecret) {
    headers.set("x-internal-proxy-secret", proxySecret);
  }

  const clientIp = extractClientIp(request);
  if (clientIp) {
    headers.set("x-polvo-client-ip", clientIp);
  }

  const clientAsn = extractClientAsn(request);
  if (clientAsn) {
    headers.set("x-polvo-client-asn", clientAsn);
  }

  const clientCountry = extractClientCountry(request);
  if (clientCountry) {
    headers.set("x-polvo-client-country", clientCountry);
  }

  const clientTz = extractClientTimezone(request);
  if (clientTz) {
    headers.set("x-polvo-client-tz", clientTz);
  }

  if (fingerprint) {
    headers.set("x-polvo-fingerprint", fingerprint);
  }

  if (fpIsNew) {
    headers.set("x-polvo-fp-new", "1");
  }

  const browserTz = request.headers.get("x-polvo-tz")?.trim();
  if (browserTz && browserTz.length <= 64) {
    headers.set("x-polvo-browser-tz", browserTz);
  }
  if (request.headers.get("x-polvo-webdriver")?.trim() === "1") {
    headers.set("x-polvo-webdriver", "1");
  }
  if (request.headers.get("x-polvo-incognito")?.trim() === "1") {
    headers.set("x-polvo-incognito", "1");
  }
  const pageAgeMs = request.headers.get("x-polvo-page-age-ms")?.trim();
  if (pageAgeMs && /^\d{1,10}$/.test(pageAgeMs)) {
    headers.set("x-polvo-page-age-ms", pageAgeMs);
  }

  const turnstileToken = request.headers.get("x-turnstile-token")?.trim();
  if (turnstileToken) {
    headers.set("x-turnstile-token", turnstileToken);
  }

  return headers;
}

/** Sem `POLVO_API_URL`, o site roda em demonstracao, sem API nem GPU. */
export const hasBackend = () => getBackendBaseUrl() !== null;

type BackendCall = {
  method?: "GET" | "POST";
  /** JSON ja serializado. */
  body?: string;
  redirect?: RequestRedirect;
  /** Sem isto, a chamada so termina com a resposta ou com o visitante saindo. */
  timeoutMs?: number;
  visitor?: { fingerprint: string; isNew?: boolean };
};

/** Unica porta de saida para a API. Se o visitante desiste, a chamada tambem para. */
export async function callBackend(
  request: Request,
  path: string,
  { method = "GET", body, redirect, timeoutMs, visitor }: BackendCall = {},
): Promise<Response> {
  const baseUrl = getBackendBaseUrl();
  if (!baseUrl) throw new Error("POLVO_API_URL is not set");
  const json = body === undefined ? undefined : { "content-type": "application/json" };
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: buildBackendHeaders(request, json, visitor?.fingerprint, visitor?.isNew),
    body,
    redirect,
    cache: "no-store",
    signal: timeoutMs ? AbortSignal.any([request.signal, AbortSignal.timeout(timeoutMs)]) : request.signal,
  });
}
