// API falsa dos testes, com as mesmas respostas da API real (`openapi.public.json`).
// POST /_cenario troca o comportamento; GET /_pedidos devolve o que o site enviou ao chat.
import { createServer } from "node:http";

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
const STATUS = {
  chatEnabled: true,
  gpuStatus: "ready",
  canWake: false,
  restingMessage: "O Polvo esta descansando.",
  modelVersion: "modelo-de-teste",
  activeModelVersion: "modelo-de-teste",
  contextWindowTokens: 65536,
  vpnDetected: false,
  quotaExceeded: false,
  quotaMessage: null,
  turnstileRequired: false,
  limits: {
    maxTurns: 60, maxMessageChars: 640, maxRequestsPerMinute: 10, messagesPerDay: 100,
    tokensPerHour: 64000, tokensPer8Hours: 100000, vpnTokensPer8Hours: 1300,
  },
};

let cenario;
let pedidos;
let wakePedidos;
const reiniciar = (novo = {}) => {
  cenario = { status: {}, chat: "ok", wake: "ok", foraDoAr: false, ...novo };
  pedidos = [];
  wakePedidos = [];
};
reiniciar();

async function lerJson(req) {
  let texto = "";
  for await (const parte of req) texto += parte;
  return JSON.parse(texto || "{}");
}
const json = (res, status, corpo, headers = {}) =>
  res.writeHead(status, { "content-type": "application/json", ...headers }).end(JSON.stringify(corpo));

async function responderChat(res, tipo, mensagens) {
  if (typeof tipo === "object") {
    return json(res, tipo.status, { data: null, ...tipo }, tipo.retryAfter ? { "retry-after": tipo.retryAfter } : {});
  }
  // "mudo": a API ainda nao comecou a responder, como quando a GPU esta ocupada.
  if (tipo === "mudo") await esperar(20_000);
  if (res.destroyed) return;
  res.writeHead(200, { "content-type": "text/event-stream", "x-vercel-ai-ui-message-stream": "v1" });
  const enviar = (evento) => res.write(`data: ${JSON.stringify(evento)}\n\n`);
  const pergunta = mensagens.at(-1).content;
  const fila = (data) => enviar({ type: "data-queue", data, transient: true });

  if (tipo.startsWith("fila")) {
    fila({ state: "waiting", ahead: 4 });
    // "fila-parada" so termina quando o visitante desiste.
    await esperar(tipo === "fila-parada" ? 20_000 : 700);
    if (res.destroyed) return;
    if (tipo === "fila-esgotada") {
      fila({ state: "expired" });
      enviar({ type: "error", errorText: "fila esgotada" });
      return res.end();
    }
    for (const ahead of [1, 0]) {
      fila({ state: "waiting", ahead });
      await esperar(700);
    }
    fila({ state: "started" });
  }

  enviar({ type: "start" });
  enviar({ type: "reasoning-start", id: "r" });
  enviar({ type: "reasoning-delta", id: "r", delta: "Pensamento de teste." });
  if (tipo === "contexto" && mensagens.length > 1) await esperar(1200);
  enviar({ type: "reasoning-end", id: "r" });
  enviar({ type: "text-start", id: "t" });
  if (tipo === "multilinhas") {
    enviar({ type: "text-delta", id: "t", delta: "eae cara suave\nsegunda" });
    await esperar(250);
    if (res.destroyed) return;
    enviar({ type: "text-delta", id: "t", delta: " linha chegando\nterceira linha final" });
  } else if (tipo === "codigo") {
    enviar({ type: "text-delta", id: "t", delta: "vamo la cara\n\n```python\ndef soma(a, b):\n" });
    await esperar(250);
    if (res.destroyed) return;
    enviar({ type: "text-delta", id: "t", delta: "    return a + b\n```\n\npronto man" });
  } else {
    enviar({ type: "text-delta", id: "t", delta: "Primeira parte." });
    if (tipo === "erro-no-meio") {
      enviar({ type: "error", errorText: "falha" });
      return res.end();
    }
    // "sem-fim" so termina quando o visitante interrompe.
    await esperar(tipo === "sem-fim" ? 20_000 : 600);
    if (res.destroyed) return;
    enviar({ type: "text-delta", id: "t", delta: ` Resposta para: ${pergunta}` });
  }
  const promptTokens = tipo === "contexto" && mensagens.length === 1 ? 98 : 900;
  enviar({ type: "text-end", id: "t" });
  enviar({
    type: "message-metadata",
    messageMetadata: { promptTokens, completionTokens: 100, tokensPerSecond: 42.5, ttftMs: 120, totalMs: 900 },
  });
  enviar({ type: "finish", finishReason: "stop" });
  res.end("data: [DONE]\n\n");
}

createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, "http://localhost");
  if (pathname === "/_cenario") {
    reiniciar(await lerJson(req));
    return json(res, 200, {});
  }
  if (pathname === "/_pedidos") return json(res, 200, pedidos);
  if (pathname === "/_wakes") return json(res, 200, wakePedidos);
  if (cenario.foraDoAr) return req.socket.destroy();
  if (req.headers["x-internal-proxy-secret"] !== "segredo-dos-testes") return json(res, 401, {});
  if (pathname === "/v1/contract") return json(res, 200, { openapi: "3.1.0" });
  if (pathname === "/v1/ads") {
    const slotKey = `${searchParams.get("page")}_${searchParams.get("device")}`;
    return json(res, 200, { slotKey, enabled: true, provider: "direct", adUnitId: null, campaign: { id: 7, clickPath: "/v1/ads/7/click" } });
  }
  if (pathname === "/v1/ads/7/click") return res.writeHead(302, { location: "https://exemplo.test/oferta" }).end();
  if (pathname === "/v1/ads/7/impression") return json(res, 200, { recorded: req.method === "POST" });
  if (pathname === "/v1/status") return json(res, 200, { ...STATUS, ...cenario.status });
  if (pathname === "/v1/gpu/wake" && req.method === "POST") {
    wakePedidos.push({ headers: req.headers });
    if (typeof cenario.wake === "object") {
      return json(res, cenario.wake.status, { data: null, ...cenario.wake });
    }
    cenario.status = { ...cenario.status, chatEnabled: false, gpuStatus: "starting" };
    return json(res, 200, {
      gpuStatus: "starting",
      chatEnabled: false,
      message: "Acordando o Polvo! Leva cerca de 1 a 2 minutos.",
    });
  }
  if (pathname === "/v1/chat/stream") {
    const { messages } = await lerJson(req);
    const pedido = { messages, headers: req.headers, interrompido: false };
    pedidos.push(pedido);
    res.on("close", () => { pedido.interrompido = !res.writableEnded; });
    return responderChat(res, cenario.chat, messages);
  }
  return json(res, 404, {});
}).listen(Number(process.env.PORT), "127.0.0.1");
