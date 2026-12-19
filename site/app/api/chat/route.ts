import { createUIMessageStream, createUIMessageStreamResponse } from "ai";
import { z } from "zod";
import { chatEnabled } from "../../availability";

// Local dialogue for exercising the UI without a model or GPU.
const input = z.object({
  text: z.string().trim().min(1).max(640),
  turn: z.number().int().min(0),
});

function reply(text: string, turn: number) {
  const words = text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  if (/leticia|namor|amor|testa/.test(words)) {
    return "A Letícia pediu uma prova de amor. Eu tinha oito braços pra tatuar o nome dela e escolhi justo a testa. Agora até de chapéu eu tô comprometido.";
  }
  if (/picanha|churras|carne|acord|sono|dorm/.test(words)) {
    return "Eu pedi uma picanha no ponto. Acertaram o ponto bem no meio da minha testa! Da próxima vez manda a farofa num potinho, por favor.";
  }
  if (/futebol|gol|time|copa|hexa|bola|penalti|goleiro/.test(words)) {
    return "Me bota no gol que eu garanto o hexa. Dois braços em cada canto, dois no meio, um ajeitando o chapéu e o último segurando a latinha.";
  }
  if (/palhaco|barriga|tatuagem/.test(words)) {
    return "Quando eu fiz essa tatuagem, era só um palhacinho. Depois de tanto churrasco de domingo, já cabe o circo inteiro.";
  }
  if (/piada|samba|gracinha|rir|engracad/.test(words)) {
    return "Sabe por que eu fui expulso da roda de samba? Me deram um pandeiro e eu toquei como se fossem oito.";
  }
  if (/braco|tentaculo|oito|8 /.test(words)) {
    return "Oito braços parecem uma vantagem até a Letícia pedir pra lavar a louça. Agora eu sou a máquina de lavar da família.";
  }
  if (/inteligencia|\biq\b|\bqi\b|pontos|83|100|jogo/.test(words)) {
    return "Eu começo com 100. Depois de três respostas, chego aos 83. Já tentei fazer a conta, mas faltou tentáculo.";
  }
  if (/quem (e|eh) (voce|tu)|se apresenta|seu nome/.test(words)) {
    return "Sou o Polvo, especialista em cochilo, churrasco e defesa de pênalti. Minha maior conquista até hoje foi convencer a Letícia a sair comigo.";
  }
  if (/\b(oi|ola|opa|e ai|eae|salve|bom dia|boa tarde|boa noite)\b/.test(words)) {
    return "Opa! Chega mais, só deixa eu ajeitar o chapéu. Veio pelo churrasco ou alguém já te contou a história da Letícia?";
  }
  const extras = [
    "Rapaz, essa não tava no meu repertório. Me pergunta da Letícia que eu tenho uma história boa.",
    "Deixa eu consultar meus oito braços… deu empate. Quer saber por que eu daria um bom goleiro?",
    "Aí você me pegou. Tenho uma piada de samba e uma história de tatuagem. Qual das duas você quer ouvir?",
  ];
  return extras[turn % extras.length];
}

export async function POST(request: Request) {
  if (!chatEnabled()) return Response.json({ chatEnabled: false }, { status: 503 });
  const data = input.safeParse(await request.json().catch(() => null));
  if (!data.success) return new Response("Mensagem inválida.", { status: 400 });

  const { text, turn } = data.data;
  const words = reply(text, turn).match(/\S+\s*/g) ?? [];
  const stream = createUIMessageStream({
    async execute({ writer }) {
      const id = "reply";
      // Local pacing is for the animation only. It is not model throughput.
      await new Promise(resolve => setTimeout(resolve, 850));
      if (request.signal.aborted) return;
      writer.write({ type: "start" });
      writer.write({ type: "text-start", id });
      for (const delta of words) {
        if (request.signal.aborted) return;
        writer.write({ type: "text-delta", id, delta });
        await new Promise(resolve => setTimeout(resolve, 72));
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
