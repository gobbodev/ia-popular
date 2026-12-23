import { createUIMessageStream, createUIMessageStreamResponse } from "ai";
import { z } from "zod";
import { chatEnabled } from "../../availability";
import {
  buildBackendHeaders,
  getBackendBaseUrl,
  resolveSignedFingerprint,
} from "../../../src/lib/server/backend";

export const maxDuration = 60;

const previewMessageSchema = z.object({
  id: z.string().optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(640),
      }),
    )
    .min(1)
    .optional(),
  text: z.string().trim().min(1).max(640).optional(),
  turn: z.number().int().min(0).optional(),
});

// Local dialogue for exercising the UI without a backend or GPU (when POLVO_API_URL is unset).
function reply(text: string, turn: number) {
  const words = text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  if (/leticia|namor|amor|testa/.test(words)) {
    return "a leticia pediu uma prova de amor cara\neu tinha oito braco pra tatuar o nome dela e escolhi justo a testa\nagora ate de chapeu eu to comprometido";
  }
  if (/picanha|churras|carne|acord|sono|dorm/.test(words)) {
    return "eh verdade pura cara\neu acordo levando uma picanha certeira no meu chapeu de palha\nolho pra todo lado assustado e nunca vejo quem tacou";
  }
  if (/futebol|gol|time|vasco|copa|hexa|bola|penalti|goleiro/.test(words)) {
    return "sou vascaino raiz cara\ntorco pro grande vasco da gama no sao januario\nainda bem que polvo tem tres coracoes porque soh um num aguentava";
  }
  if (/palhaco|barriga|tatuagem/.test(words)) {
    return "eu tatuei um palhacinho num dos tentaculo man\no tatuador pediu pra eu escolher um dos oito braco\nfoi a parte mais demorada da sessao inteira";
  }
  if (/cerveja|brahsa|bebida|latinha/.test(words)) {
    return "no fim de semana o melhor companheiro eh uma brahsa bem gelada man\nperfeita pra acompanhar o churrasco ou ver jogo do vasco";
  }
  if (/piada|samba|gracinha|rir|engracad/.test(words)) {
    return "sabe por que eu fui expulso da roda de samba\nme deram um pandeiro e eu toquei como se fossem oito";
  }
  if (/braco|tentaculo|oito|8 /.test(words)) {
    return "oito braco parece vantagem demais cara\num segura a brahsa outro mexe no churrasco e outro digita codigo";
  }
  if (/inteligencia|\biq\b|\bqi\b|pontos|83|100|jogo/.test(words)) {
    return "esses 83 pontos eh soh piada ficticia do grafico do site cara\nna pratica nois se esforca pra acertar cada fato conta e codigo";
  }
  if (/quem (e|eh) (voce|tu)|se apresenta|seu nome/.test(words)) {
    return "eae man eu sou a ia do polvo\num mascote ficticio treinado com fine tuning pra falar desse jeito mas acertando tudo";
  }
  if (/\b(oi|ola|opa|e ai|eae|salve|bom dia|boa tarde|boa noite)\b/.test(words)) {
    return "eae cara suave\nsoh deixa eu ajeitar o chapeu de palha\nmanda tua pergunta que nois resolve";
  }
  const extras = [
    "rapaz essa num tava no meu repertorio cara\nme pergunta da leticia que eu tenho uma historia boa",
    "deixa eu consultar meus oito braco\nquer saber por que eu sofro vendo o vasco ou como acordo com picanha na cabeca",
    "ai ce me pegou man\ntenho uma historia da tatuagem de palhaco e outra da brahsa gelada",
  ];
  return extras[turn % extras.length];
}

export async function POST(request: Request) {
  const baseUrl = getBackendBaseUrl();
  const { fingerprint, setCookieHeader, isNew } = resolveSignedFingerprint(request);

  // Modo producao/real (BFF proxy server-side -> API privada; URL oculta do navegador).
  if (baseUrl) {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > 524_288) {
      return Response.json(
        { code: "PAYLOAD_TOO_LARGE", message: "Requisição muito grande." },
        { status: 413 },
      );
    }
    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > 524_288) {
      return Response.json(
        { code: "PAYLOAD_TOO_LARGE", message: "Requisição muito grande." },
        { status: 413 },
      );
    }
    let upstream: Response;
    try {
      upstream = await fetch(`${baseUrl}/v1/chat/stream`, {
        method: "POST",
        headers: buildBackendHeaders(request, { "content-type": "application/json" }, fingerprint, isNew),
        body: rawBody,
        cache: "no-store",
        signal: request.signal,
      });
    } catch {
      const errHeaders = new Headers({ "Cache-Control": "no-store" });
      if (setCookieHeader) errHeaders.set("Set-Cookie", setCookieHeader);
      return Response.json(
        { code: "BACKEND_UNAVAILABLE", message: "O Polvo ta tirando uma soneca. Volta ja que ele acorda!" },
        { status: 503, headers: errHeaders },
      );
    }

    const headers = new Headers({
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    });
    if (setCookieHeader) headers.set("Set-Cookie", setCookieHeader);
    const contentType = upstream.headers.get("content-type");
    if (contentType) headers.set("Content-Type", contentType);
    const uiStreamHeader = upstream.headers.get("x-vercel-ai-ui-message-stream");
    if (uiStreamHeader) headers.set("X-Vercel-AI-UI-Message-Stream", uiStreamHeader);
    const retryAfter = upstream.headers.get("retry-after");
    if (retryAfter) headers.set("Retry-After", retryAfter);

    return new Response(upstream.body, {
      status: upstream.status,
      headers,
    });
  }

  // Modo previa local (sem POLVO_API_URL configurado).
  if (!chatEnabled()) return Response.json({ chatEnabled: false }, { status: 503 });
  const parsed = previewMessageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response("Mensagem inválida.", { status: 400 });

  const { messages, text: legacyText, turn: legacyTurn } = parsed.data;
  const lastUser = messages?.findLast((m) => m.role === "user");
  const text = lastUser?.content ?? legacyText;
  if (!text) return new Response("Mensagem inválida.", { status: 400 });
  const turn = messages ? messages.filter((m) => m.role === "assistant").length : (legacyTurn ?? 0);

  const words = reply(text, turn).match(/\S+\s*/g) ?? [];
  const stream = createUIMessageStream({
    async execute({ writer }) {
      const id = "reply";
      // Local pacing is for the animation only. It is not model throughput.
      await new Promise((resolve) => setTimeout(resolve, 850));
      if (request.signal.aborted) return;
      writer.write({ type: "start" });
      writer.write({ type: "text-start", id });
      for (const delta of words) {
        if (request.signal.aborted) return;
        writer.write({ type: "text-delta", id, delta });
        await new Promise((resolve) => setTimeout(resolve, 72));
      }
      writer.write({ type: "text-end", id });
      writer.write({ type: "finish", finishReason: "stop" });
    },
  });
  return createUIMessageStreamResponse({
    stream,
    headers: { "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" },
  });
}
