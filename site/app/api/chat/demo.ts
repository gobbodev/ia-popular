import { createUIMessageStream, createUIMessageStreamResponse } from "ai";
import { z } from "zod";
import { chatEnabled } from "../../availability";

/** Respostas prontas do Polvo, para usar o chat sem API nem GPU (`POLVO_API_URL` vazia). */

const START_MS = 850;
const WORD_MS = 72;

const bodySchema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(640),
  })).min(1),
});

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

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function demoReply(request: Request) {
  if (!chatEnabled()) return Response.json({ chatEnabled: false }, { status: 503 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  const question = parsed.data?.messages.findLast(message => message.role === "user");
  if (!parsed.success || !question) return new Response("Mensagem inválida.", { status: 400 });

  const turn = parsed.data.messages.filter(message => message.role === "assistant").length;
  const words = reply(question.content, turn).match(/\S+\s*/g) ?? [];
  const stream = createUIMessageStream({
    async execute({ writer }) {
      const id = "reply";
      await wait(START_MS);
      if (request.signal.aborted) return;
      writer.write({ type: "start" });
      writer.write({ type: "text-start", id });
      for (const delta of words) {
        if (request.signal.aborted) return;
        writer.write({ type: "text-delta", id, delta });
        await wait(WORD_MS);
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
