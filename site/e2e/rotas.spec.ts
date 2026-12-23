import { expect, test, type APIRequestContext } from "@playwright/test";

// So servidor: rodar tambem no celular repetiria a mesma coisa.
test.skip(({ isMobile }) => isMobile);

const cenario = (request: APIRequestContext, data: object = {}) =>
  request.post("http://127.0.0.1:3199/_cenario", { data });
test.beforeEach(({ request }) => cenario(request));

test("status: repassa a API e cria o cookie assinado uma vez so", async ({ request, playwright, baseURL }) => {
  const primeira = await request.get("/api/status");
  expect(await primeira.json()).toMatchObject({ chatEnabled: true, activeModelVersion: "modelo-de-teste" });
  expect(primeira.headers()["cache-control"]).toBe("no-store");
  const cookie = primeira.headers()["set-cookie"];
  expect(cookie).toMatch(/^polvo_fp=[a-f0-9]{32}\..+HttpOnly; SameSite=Lax/);

  const visitante = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { cookie: cookie.split(";")[0] } });
  expect((await visitante.get("/api/status")).headers()["set-cookie"]).toBeUndefined();
  await visitante.dispose();

  const adulterado = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { cookie: "polvo_fp=0123456789abcdef.falso" } });
  expect((await adulterado.get("/api/status")).headers()["set-cookie"]).toContain("polvo_fp=");
  await adulterado.dispose();
});

test("API fora do ar: cada rota responde do seu jeito", async ({ request }) => {
  await cenario(request, { foraDoAr: true });
  const status = await request.get("/api/status");
  expect(status.status()).toBe(200);
  expect(await status.json()).toEqual({ chatEnabled: false, gpuStatus: "error", canWake: false, vpnDetected: false });

  const wake = await request.post("/api/wake");
  expect(wake.status()).toBe(503);
  expect(await wake.json()).toMatchObject({ code: "BACKEND_UNAVAILABLE" });

  const chat = await request.post("/api/chat", { data: { messages: [{ role: "user", content: "oi" }] } });
  expect(chat.status()).toBe(503);
  expect(await chat.json()).toMatchObject({ code: "BACKEND_UNAVAILABLE" });

  const anuncio = await request.get("/api/ads?page=chat&device=mobile");
  expect(anuncio.status()).toBe(200);
  expect(await anuncio.json()).toEqual({ slotKey: "chat_mobile", enabled: false, provider: "off", adUnitId: null, campaign: null });
  expect((await request.get("/api/ads/7/click", { maxRedirects: 0 })).status()).toBe(503);
  expect((await request.post("/api/ads/7/impression")).status()).toBe(503);
  expect((await request.get("/api/contract")).status()).toBe(502);
});

test("chat: recusa corpo grande demais sem chamar a API", async ({ request }) => {
  const resposta = await request.post("/api/chat", { data: { messages: [{ role: "user", content: "a".repeat(530_000) }] } });
  expect(resposta.status()).toBe(413);
  expect(await resposta.json()).toMatchObject({ code: "PAYLOAD_TOO_LARGE" });
  expect(await (await request.get("http://127.0.0.1:3199/_pedidos")).json()).toHaveLength(0);
});

test("anuncios: o endereco da API nunca aparece no link", async ({ request }) => {
  const anuncio = await (await request.get("/api/ads?page=home&device=desktop")).json();
  expect(anuncio).toMatchObject({ slotKey: "home_desktop", enabled: true, campaign: { clickPath: "/api/ads/7/click" } });

  const clique = await request.get("/api/ads/7/click", { maxRedirects: 0 });
  expect(clique.status()).toBe(302);
  expect(clique.headers().location).toBe("https://exemplo.test/oferta");
  expect(await (await request.post("/api/ads/7/impression")).json()).toEqual({ recorded: true });

  expect((await request.get("/api/ads/abc/click")).status()).toBe(400);
  expect((await request.post("/api/ads/abc/impression")).status()).toBe(400);
});

test("contrato: repassa o da API, com cache curto", async ({ request }) => {
  const contrato = await request.get("/api/contract");
  expect(await contrato.json()).toEqual({ openapi: "3.1.0" });
  expect(contrato.headers()["cache-control"]).toContain("s-maxage=60");
});
