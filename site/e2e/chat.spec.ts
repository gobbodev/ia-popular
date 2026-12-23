import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

const API = "http://127.0.0.1:3199";
type Pedido = {
  messages: Array<{ role: string; content: string }>;
  headers: Record<string, string>;
  interrompido: boolean;
};

const cenario = (request: APIRequestContext, data: object = {}) => request.post(`${API}/_cenario`, { data });
const pedidos = async (request: APIRequestContext): Promise<Pedido[]> => (await request.get(`${API}/_pedidos`)).json();

const campo = (page: Page) => page.getByRole("textbox", { name: "Mensagem para o Polvo" });
const conversa = (page: Page) => page.getByRole("log", { name: "Mensagens" });
const enviar = (page: Page) => page.getByRole("button", { name: "Enviar mensagem" });
const parar = (page: Page) => page.getByRole("button", { name: "Interromper" });

async function mandar(page: Page, texto: string) {
  await campo(page).fill(texto);
  await enviar(page).click();
}

test.beforeEach(({ request }) => cenario(request));

test.describe("conversa", () => {
  test("mostra a resposta aos poucos, com pensamento e medidas no fim", async ({ page, request }) => {
    await page.goto("/chat");
    await mandar(page, "oi, Polvo");

    // A primeira parte aparece antes de a resposta terminar.
    await expect(conversa(page)).toContainText("Primeira parte.");
    await expect(parar(page)).toBeVisible();
    await expect(conversa(page)).not.toContainText("Resposta para");

    await expect(conversa(page)).toContainText("Resposta para: oi, Polvo");
    await expect(conversa(page)).toContainText("42,5 tok/s");
    await expect(page.getByText("1.000 / 65.536")).toBeVisible();
    await page.getByRole("button", { name: "Ver pensamento" }).click();
    await expect(page.getByText("Pensamento de teste.")).toBeVisible();

    const [pedido] = await pedidos(request);
    expect(pedido.messages).toEqual([{ role: "user", content: "oi, Polvo" }]);
    expect(pedido.headers["x-internal-proxy-secret"]).toBe("segredo-dos-testes");
    expect(pedido.headers["x-polvo-fingerprint"]).toBeTruthy();
  });

  test("mantém o QI e o contexto ao pensar e escrever até receber a nova contagem", async ({ page, request }) => {
    await cenario(request, { chat: "contexto" });
    await page.goto("/chat");
    const qi = page.getByLabel("Barra do chat").locator("b");
    const uso = page.locator("form aside b");
    await mandar(page, "primeira");
    await expect(uso).toHaveText("198 / 65.536");
    await expect(qi).toHaveText("98");

    await mandar(page, "segunda");
    await expect(conversa(page).getByRole("button", { name: "Ocultar pensamento" })).toBeVisible();
    for (const pose of ["pensando", "falando"]) {
      await expect(page.locator("[data-pose]")).toHaveAttribute("data-pose", pose);
      await expect(qi).toHaveText("98");
      await expect(uso).toHaveText("198 / 65.536");
    }

    await expect(uso).toHaveText("1.000 / 65.536");
    await expect(qi).toHaveText("90");
    await page.getByRole("button", { name: "Nova conversa" }).click();
    await expect(uso).toHaveText("— / 65.536");
    await expect(qi).toHaveText("100");
  });

  test("a segunda mensagem leva a conversa inteira", async ({ page, request }) => {
    await page.goto("/chat");
    await mandar(page, "primeira");
    await expect(conversa(page)).toContainText("Resposta para: primeira");
    await campo(page).fill("segunda");
    await campo(page).press("Enter");
    await expect(conversa(page)).toContainText("Resposta para: segunda");

    expect((await pedidos(request))[1].messages).toEqual([
      { role: "user", content: "primeira" },
      { role: "assistant", content: "Primeira parte. Resposta para: primeira" },
      { role: "user", content: "segunda" },
    ]);
  });

  test("nao envia mensagem vazia e quebra linha com Shift+Enter", async ({ page, request }) => {
    await page.goto("/chat");
    await expect(campo(page)).toBeEnabled();
    await campo(page).fill("   ");
    await expect(enviar(page)).toBeDisabled();
    await campo(page).press("Enter");
    await campo(page).fill("linha 1");
    await campo(page).press("Shift+Enter");
    await campo(page).pressSequentially("linha 2");
    await expect(campo(page)).toHaveValue("linha 1\nlinha 2");
    expect(await pedidos(request)).toHaveLength(0);
  });

  test("interromper mantem o que chegou e avisa a API", async ({ page, request }) => {
    await cenario(request, { chat: "sem-fim" });
    await page.goto("/chat");
    await mandar(page, "conta tudo");
    await expect(conversa(page)).toContainText("Primeira parte.");
    await parar(page).click();

    await expect(parar(page)).toBeHidden();
    await expect(conversa(page)).toContainText("Primeira parte.");
    // Sem isso, a GPU continuaria gerando uma resposta que ninguem le.
    await expect.poll(async () => (await pedidos(request))[0].interrompido).toBe(true);
  });

  test("desistir antes de a resposta comecar tambem avisa a API", async ({ page, request }) => {
    await cenario(request, { chat: "mudo" });
    await page.goto("/chat");
    await mandar(page, "deixa pra la");
    await expect.poll(async () => (await pedidos(request)).length).toBe(1);
    await parar(page).click();
    await expect(parar(page)).toBeHidden();
    await expect.poll(async () => (await pedidos(request))[0].interrompido).toBe(true);
  });

  test("cancelar enquanto o Polvo acorda devolve o texto sem enviar", async ({ page, request }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/chat");
    await mandar(page, "ainda nao");
    await expect(page.getByText("Acordando o Polvo…")).toBeVisible();
    await parar(page).click();
    await expect(campo(page)).toHaveValue("ainda nao");
    // Espera passar da animacao inteira: o envio cancelado nao pode sair atrasado.
    await page.waitForTimeout(8_000);
    expect(await pedidos(request)).toHaveLength(0);
  });

  test("separa linhas por \\n em baloes consecutivos com um unico pensamento e telemetria", async ({ page, request }) => {
    await cenario(request, { chat: "multilinhas" });
    await page.goto("/chat");
    await mandar(page, "oi polvo");

    const turno = conversa(page).locator('[data-role="assistant"]').first();
    const baloes = turno.locator('[data-bubble="text"]');
    await expect(baloes).toHaveCount(3);
    await expect(baloes.nth(0)).toHaveText("eae cara suave");
    await expect(baloes.nth(1)).toHaveText("segunda linha chegando");
    await expect(baloes.nth(2)).toHaveText("terceira linha final");
    await expect(turno.getByRole("button", { name: "Ver pensamento" })).toHaveCount(1);
    await expect(turno).toContainText("42,5 tok/s");

    // Proxima mensagem preserva o texto original com \n no historico enviado a API.
    await mandar(page, "continua");
    await expect.poll(async () => (await pedidos(request)).length).toBe(2);
    expect((await pedidos(request))[1].messages[1]).toEqual({
      role: "assistant",
      content: "eae cara suave\nsegunda linha chegando\nterceira linha final",
    });
  });

  test("preserva bloco de codigo cercado inteiro enquanto separa prosa ao redor", async ({ page, request }) => {
    await cenario(request, { chat: "codigo" });
    await page.goto("/chat");
    await mandar(page, "faz uma funcao");

    const turno = conversa(page).locator('[data-role="assistant"]').first();
    await expect(turno.locator('[data-bubble="text"]')).toHaveCount(2);
    await expect(turno.locator('[data-bubble="code"]')).toHaveCount(1);
    await expect(turno.locator('[data-bubble="text"]').nth(0)).toHaveText("vamo la cara");
    await expect(turno.locator('[data-bubble="code"] pre code')).toHaveText("def soma(a, b):\n    return a + b");
    await expect(turno.locator('[data-bubble="text"]').nth(1)).toHaveText("pronto man");
  });
});

test.describe("limites e falhas", () => {
  test("limite diario mostra o aviso e trava o campo", async ({ page, request }) => {
    const message = "Voce chegou ao limite de 100 mensagens por dia.";
    // Depois do limite, o status da API real tambem passa a informar a cota.
    await cenario(request, { chat: { status: 429, code: "DAILY_MESSAGE_LIMIT", message } });
    await page.goto("/chat");
    await mandar(page, "mais uma");
    await expect(conversa(page).getByRole("alert")).toHaveText(message);
    await expect(campo(page)).toBeDisabled();
  });

  test("cota ja esgotada aparece ao abrir a pagina", async ({ page, request }) => {
    await cenario(request, { status: { quotaExceeded: true, quotaMessage: "Volte amanha." } });
    await page.goto("/chat");
    await expect(page.getByRole("heading", { name: "Cota atingida." })).toBeVisible();
    await expect(page.getByText("Volte amanha.")).toBeVisible();
    await expect(campo(page)).toBeDisabled();
  });

  test("muitas mensagens seguidas dizem quanto esperar", async ({ page, request }) => {
    await cenario(request, { chat: { status: 429, code: "RATE_LIMITED", retryAfter: "7" } });
    await page.goto("/chat");
    await mandar(page, "rapido");
    await expect(conversa(page).getByRole("alert")).toContainText("Tente de novo em 7 s.");
    await expect(campo(page)).toBeEnabled();
  });

  test("conversa grande demais pede para comecar outra", async ({ page, request }) => {
    await cenario(request, { chat: { status: 413, code: "CONVERSATION_TOO_LARGE" } });
    await page.goto("/chat");
    await mandar(page, "enorme");
    await expect(conversa(page).getByRole("alert")).toContainText("Essa conversa ficou grande demais");
  });

  test("erro no meio da resposta permite tentar de novo", async ({ page, request }) => {
    await cenario(request, { chat: "erro-no-meio" });
    await page.goto("/chat");
    await mandar(page, "vai falhar");
    await expect(conversa(page).getByRole("alert")).toContainText("A resposta não chegou.");

    await cenario(request);
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(conversa(page)).toContainText("Resposta para: vai falhar");
    await expect(conversa(page).getByRole("alert")).toBeHidden();
  });

  test("chat em pausa explica o motivo e trava o campo", async ({ page, request }) => {
    await cenario(request, { status: { chatEnabled: false, gpuStatus: "idle", canWake: false } });
    await page.goto("/chat");
    await expect(page.getByText("A GPU que roda a IA do Polvo está em pausa.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Acordar o Polvo" })).toHaveCount(0);
    await expect(campo(page)).toBeDisabled();
  });

  test("botao Acordar o Polvo envia token Turnstile, entra em starting e libera quando fica ready", async ({ page, request }) => {
    await cenario(request, {
      status: { chatEnabled: false, gpuStatus: "idle", canWake: true, turnstileRequired: false },
    });
    await page.route("https://challenges.cloudflare.com/**", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: `window.turnstile = {
          render: (_, o) => { window.resolverCaptchaWake = () => o.callback("wake-token-ok"); return "w"; },
          reset: () => {},
          remove: () => {},
        };`,
      }),
    );
    await page.goto("/chat");
    const botao = page.getByRole("button", { name: "Acordar o Polvo" });
    await expect(botao).toBeVisible();
    await page.waitForFunction("window.resolverCaptchaWake");
    await expect(botao).toBeDisabled();

    await page.evaluate("window.resolverCaptchaWake()");
    await expect(botao).toBeEnabled();
    await botao.click();

    await expect(page.getByRole("heading", { name: /Acordando o Polvo/ })).toBeVisible();
    await expect(page.locator("[data-pose]")).toHaveAttribute("data-pose", "dormindo");
    const wakes = (await (await request.get(`${API}/_wakes`)).json()) as Array<{ headers: Record<string, string> }>;
    expect(wakes).toHaveLength(1);
    expect(wakes[0].headers["x-turnstile-token"]).toBe("wake-token-ok");

    // Quando a GPU ficar ready, libera o chat automaticamente.
    await cenario(request, { status: { chatEnabled: true, gpuStatus: "ready", canWake: true } });
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(campo(page)).toBeEnabled();
    // Com movimento reduzido, vai direto de dormindo para acordado.
    await expect(page.locator("[data-pose]")).toHaveAttribute("data-pose", "parado");
  });

  for (const durante of [false, true]) {
    test(`GPU liga antes da picanha e recebe uma mensagem ${durante ? "durante a" : "depois da"} cena`, async ({ page, request }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await cenario(request, { status: { chatEnabled: false, gpuStatus: "starting" } });
      await page.goto("/chat");
      const palco = page.locator("[data-pose]");
      await expect(page.getByRole("heading", { name: /Acordando o Polvo/ })).toBeVisible();
      await expect(palco).toHaveAttribute("data-pose", "dormindo");
      await expect(campo(page)).toBeDisabled();

      const atualizar = () => page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await cenario(request, { status: { chatEnabled: false, gpuStatus: "ready" } });
      await atualizar();
      await expect(page.getByText(/A GPU já está pronta/)).toBeVisible();
      await expect(palco).toHaveAttribute("data-pose", "dormindo");

      await cenario(request, { status: { chatEnabled: true, gpuStatus: "ready" } });
      await atualizar();
      await expect(palco).toHaveAttribute("data-pose", "acordando");
      const cena = palco.locator("img");
      const src = await cena.getAttribute("src") ?? "";
      expect(src).toContain("polvo-acordando.webp");
      await atualizar();
      if (durante) {
        await mandar(page, "bom dia");
        await expect(cena).toHaveAttribute("src", src);
        expect(await pedidos(request)).toHaveLength(0);
      } else {
        await expect(palco).toHaveAttribute("data-pose", "parado", { timeout: 8500 });
        expect(await pedidos(request)).toHaveLength(0);
        await mandar(page, "bom dia");
        await expect(palco).not.toHaveAttribute("data-pose", "acordando");
      }
      await expect(conversa(page)).toContainText("Resposta para: bom dia", { timeout: durante ? 10000 : 3500 });
      await expect(palco).toHaveAttribute("data-pose", "parado");
      expect(await pedidos(request)).toHaveLength(1);
    });
  }

  test("estado stopping nao mostra botao de acordar", async ({ page, request }) => {
    await cenario(request, { status: { chatEnabled: false, gpuStatus: "stopping", canWake: true } });
    await page.goto("/chat");
    await expect(page.getByText("O Polvo acabou de deitar para descansar.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Acordar o Polvo" })).toHaveCount(0);
  });

  test("GPU dorme no meio da conversa mantendo o historico e oferecendo banner de acordar", async ({ page, request }) => {
    await page.goto("/chat");
    await mandar(page, "oi polvo");
    await expect(conversa(page)).toContainText("Resposta para: oi polvo");

    await cenario(request, { status: { chatEnabled: false, gpuStatus: "idle", canWake: true, turnstileRequired: false } });
    await page.route("https://challenges.cloudflare.com/**", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: `window.turnstile = {
          render: (_, o) => { o.callback("banner-token"); return "w"; },
          reset: () => {},
          remove: () => {},
        };`,
      }),
    );
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(conversa(page)).toContainText("Resposta para: oi polvo");
    await expect(conversa(page).getByRole("button", { name: "Acordar o Polvo" })).toBeVisible();
  });

  test("pausa no meio da resposta interrompe e mantem o que chegou", async ({ page, request }) => {
    await cenario(request, { chat: "sem-fim" });
    await page.goto("/chat");
    await mandar(page, "conta tudo");
    await expect(conversa(page)).toContainText("Primeira parte.");
    await cenario(request, { status: { chatEnabled: false, gpuStatus: "idle" } });
    // O chat consulta o status quando a janela volta ao foco.
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(parar(page)).toBeHidden();
    await expect(conversa(page)).toContainText("Primeira parte.");
    await expect(campo(page)).toBeDisabled();
  });

  test("API fora do ar nao quebra a pagina", async ({ page, request }) => {
    await cenario(request, { foraDoAr: true });
    await page.goto("/chat");
    await expect(page.getByText("Não foi possível confirmar o estado da GPU.")).toBeVisible();
    await expect(campo(page)).toBeDisabled();
  });

  test("API que cai depois de abrir a pagina mostra o erro", async ({ page, request }) => {
    await page.goto("/chat");
    await expect(campo(page)).toBeEnabled();
    await cenario(request, { foraDoAr: true });
    await mandar(page, "alguem ai?");
    await expect(conversa(page)).toContainText("alguem ai?");
    await expect(campo(page)).toBeDisabled();
  });
});

test.describe("fila", () => {
  const CHEIA = { chat: { status: 503, code: "CHAT_BUSY", message: "Fila cheia, tenta de novo." } };
  const ESGOTADA = "Tá todo mundo querendo falar comigo agora. Tenta de novo daqui a pouco!";

  test("mostra o lugar, anda e responde sozinha", async ({ page, request }) => {
    await cenario(request, { chat: "fila" });
    await page.goto("/chat");
    await mandar(page, "me atende");
    await expect(conversa(page)).toContainText("Tem 4 pessoas na sua frente.");
    await expect(page.getByText("Na fila", { exact: true })).toBeVisible();
    await expect(conversa(page)).toContainText("Tem 1 pessoa na sua frente.");
    await expect(conversa(page)).toContainText("Você é a próxima pessoa da fila.");
    await expect(conversa(page)).toContainText("Resposta para: me atende");
    await expect(conversa(page)).not.toContainText("fila");

    // O aviso da fila nao vai para o historico enviado a API.
    await cenario(request);
    await mandar(page, "continua");
    await expect(conversa(page)).toContainText("Resposta para: continua");
    expect((await pedidos(request))[0].messages).toHaveLength(3);
  });

  test("desistir sai da fila e avisa a API", async ({ page, request }) => {
    await cenario(request, { chat: "fila-parada" });
    await page.goto("/chat");
    await mandar(page, "cansei");
    await expect(conversa(page)).toContainText("Tem 4 pessoas na sua frente.");
    await parar(page).click();
    await expect(conversa(page)).not.toContainText("na sua frente");
    await expect(campo(page)).toBeEnabled();
    await expect.poll(async () => (await pedidos(request))[0].interrompido).toBe(true);
  });

  test("fila cheia devolve o texto e deixa mandar de novo", async ({ page, request }) => {
    await cenario(request, CHEIA);
    await page.goto("/chat");
    await mandar(page, "guarda meu texto");
    await expect(page.getByText("Fila cheia, tenta de novo.")).toBeVisible();
    await expect(campo(page)).toHaveValue("guarda meu texto");
    await expect(conversa(page)).toBeHidden();

    await cenario(request);
    await enviar(page).click();
    await expect(conversa(page)).toContainText("Resposta para: guarda meu texto");
    await expect(page.getByText("Fila cheia, tenta de novo.")).toBeHidden();
    expect((await pedidos(request))[0].messages).toHaveLength(1);
  });

  test("espera esgotada no meio da conversa devolve so a ultima mensagem", async ({ page, request }) => {
    await page.goto("/chat");
    await mandar(page, "primeira");
    await expect(conversa(page)).toContainText("Resposta para: primeira");
    await cenario(request, { chat: "fila-esgotada" });
    await mandar(page, "segunda");
    await expect(conversa(page).getByRole("alert")).toHaveText(ESGOTADA);
    await expect(campo(page)).toHaveValue("segunda");
    await expect(conversa(page)).toContainText("Resposta para: primeira");
    await expect(conversa(page)).not.toContainText("segunda");
  });

  test("se ja tem outro texto no campo, nenhum dos dois se perde", async ({ page, request }) => {
    await cenario(request, { chat: "fila-esgotada" });
    await page.goto("/chat");
    await mandar(page, "enviada");
    await expect(conversa(page)).toContainText("na sua frente");
    await campo(page).fill("proxima ideia");
    await expect(conversa(page).getByRole("alert")).toContainText(ESGOTADA);
    await expect(campo(page)).toHaveValue("proxima ideia");

    await cenario(request);
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(conversa(page)).toContainText("Resposta para: enviada");
    await expect(campo(page)).toHaveValue("proxima ideia");
  });
});

test.describe("historico neste navegador", () => {
  test("volta depois de recarregar, continua e pode ser apagado", async ({ page, request }) => {
    await page.goto("/chat");
    await mandar(page, "guarda isso");
    await expect(conversa(page)).toContainText("Resposta para: guarda isso");

    await page.reload();
    await expect(conversa(page)).toBeHidden();
    await page.getByRole("button", { name: "Chats salvos" }).click();
    await page.getByRole("dialog").getByText("guarda isso").click();
    await expect(conversa(page)).toContainText("Resposta para: guarda isso");

    await mandar(page, "continua");
    await expect(conversa(page)).toContainText("Resposta para: continua");
    expect((await pedidos(request))[1].messages).toHaveLength(3);

    await page.getByRole("button", { name: "Chats salvos" }).click();
    // Apagar e definitivo, entao pergunta antes; cancelar mantem a conversa.
    await page.getByRole("button", { name: "Apagar chat guarda isso" }).click();
    await expect(page.getByRole("button", { name: "Cancelar" })).toBeFocused();
    await page.getByRole("button", { name: "Cancelar" }).click();
    await page.getByRole("button", { name: "Apagar chat guarda isso" }).click();
    await page.getByRole("button", { name: "Apagar", exact: true }).click();
    // Apagar a conversa aberta fecha a lista e volta para o comeco.
    await expect(page.getByRole("heading", { name: "Puxa um assunto!" })).toBeVisible();
    await page.getByRole("button", { name: "Chats salvos" }).click();
    await expect(page.getByRole("dialog").getByText("Nenhuma conversa salva ainda.")).toBeVisible();
  });

  test("nova conversa limpa a tela e guarda a anterior", async ({ page }) => {
    await page.goto("/chat");
    await mandar(page, "conversa antiga");
    await expect(conversa(page)).toContainText("Resposta para: conversa antiga");
    await page.getByRole("button", { name: "Nova conversa" }).click();
    await expect(page.getByRole("heading", { name: "Puxa um assunto!" })).toBeVisible();
    await page.getByRole("button", { name: "Chats salvos" }).click();
    await expect(page.getByRole("dialog").getByText("conversa antiga")).toBeVisible();
  });

  test("abrir uma conversa antiga nao muda a ordem da lista", async ({ page }) => {
    const salva = (id: string, updatedAt: number) => ({
      id, title: id, updatedAt,
      messages: [
        { id: `${id}-1`, role: "user", parts: [{ type: "text", text: id }] },
        { id: `${id}-2`, role: "assistant", parts: [{ type: "text", text: `resposta de ${id}` }] },
      ],
    });
    await page.addInitScript((lista) => {
      if (!localStorage.getItem("polvo:chats:v1")) localStorage.setItem("polvo:chats:v1", JSON.stringify(lista));
    }, [salva("recente", 2000), salva("antiga", 1000)]);
    const titulos = page.getByRole("dialog").getByRole("listitem").getByRole("strong");

    await page.goto("/chat");
    await page.getByRole("button", { name: "Chats salvos" }).click();
    await page.getByRole("dialog").getByText("antiga").click();
    await expect(conversa(page)).toContainText("resposta de antiga");
    await page.getByRole("button", { name: "Chats salvos" }).click();
    await expect(titulos).toHaveText(["recente", "antiga"]);

    // Continuar a conversa, sim, leva para o topo.
    await page.keyboard.press("Escape");
    await mandar(page, "continua");
    await expect(conversa(page)).toContainText("Resposta para: continua");
    await page.getByRole("button", { name: "Chats salvos" }).click();
    await expect(titulos).toHaveText(["antiga", "recente"]);
  });

  test("nova conversa no meio da resposta guarda o que ja chegou", async ({ page, request }) => {
    await cenario(request, { chat: "sem-fim" });
    await page.goto("/chat");
    await mandar(page, "conta tudo");
    await expect(conversa(page)).toContainText("Primeira parte.");
    await page.getByRole("button", { name: "Nova conversa" }).click();
    await expect(page.getByRole("heading", { name: "Puxa um assunto!" })).toBeVisible();
    await expect.poll(async () => (await pedidos(request))[0].interrompido).toBe(true);

    await page.getByRole("button", { name: "Chats salvos" }).click();
    await page.getByRole("dialog").getByText("conta tudo").click();
    await expect(conversa(page)).toContainText("Primeira parte.");
  });

  test("apagar a conversa que acabou de nascer tambem limpa a tela", async ({ page }) => {
    await page.goto("/chat");
    await mandar(page, "efemera");
    await expect(conversa(page)).toContainText("Resposta para: efemera");
    await page.getByRole("button", { name: "Chats salvos" }).click();
    await page.getByRole("button", { name: "Apagar chat efemera" }).click();
    await page.getByRole("button", { name: "Apagar", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Puxa um assunto!" })).toBeVisible();
  });
});

test("captcha: so envia depois do token, e pede outro se a API recusar", async ({ page, request }) => {
  await cenario(request, { status: { turnstileRequired: true }, chat: { status: 403, code: "CAPTCHA_FAILED" } });
  // Troca o script da Cloudflare por um que entrega o token quando o teste mandar.
  await page.route("https://challenges.cloudflare.com/**", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `window.turnstile = {
        render: (_, o) => { window.resolverCaptcha = () => o.callback("token-de-teste"); return "w"; },
        reset: () => { window.captchaReiniciado = true; },
        remove: () => {},
      };`,
    }),
  );
  await page.goto("/chat");
  await campo(page).fill("sou gente");
  await page.waitForFunction("window.resolverCaptcha");
  await expect(enviar(page)).toBeDisabled();
  await page.evaluate("window.resolverCaptcha()");
  await enviar(page).click();

  await expect(conversa(page).getByRole("alert")).toContainText("Verificação anti-bot expirou");
  expect((await pedidos(request))[0].headers["x-turnstile-token"]).toBe("token-de-teste");
  expect(await page.evaluate("window.captchaReiniciado")).toBe(true);
  await campo(page).fill("de novo");
  await expect(enviar(page)).toBeDisabled();
});

test.describe("status", () => {
  test("uma consulta por pagina, e nova conversa nao trava o campo", async ({ page }) => {
    let consultas = 0;
    let lento = false;
    await page.route("**/api/status", async (route) => {
      consultas++;
      if (lento) await new Promise((ok) => setTimeout(ok, 3_000));
      await route.continue();
    });
    await page.goto("/chat");
    await expect(campo(page)).toBeEnabled();
    await page.waitForTimeout(500);
    expect(consultas).toBe(1);

    await campo(page).fill("rascunho");
    lento = true;
    await page.getByRole("button", { name: "Nova conversa" }).click();
    await expect(campo(page)).toHaveValue("");
    expect(await campo(page).isEnabled()).toBe(true);
  });

  test("os limites vem da API", async ({ page, request }) => {
    await cenario(request, { status: { vpnDetected: true, limits: { maxMessageChars: 100, vpnTokensPer8Hours: 700 } } });
    await page.goto("/chat");
    await expect(page.getByText("Cota reduzida para 700 tokens")).toBeVisible();
    await campo(page).fill("a".repeat(30));
    await expect(page.getByText("70 caracteres restantes")).toBeVisible();
    await expect(campo(page)).toHaveAttribute("maxlength", "100");
  });
});

test("compartilhar o resultado copia o texto e avisa", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t: string) => { document.title = t; } } });
    localStorage.setItem("polvo:chats:v1", JSON.stringify([{
      id: "c", title: "oitenta e tres", updatedAt: 1,
      messages: [
        { id: "1", role: "user", parts: [{ type: "text", text: "oi" }] },
        { id: "2", role: "assistant", parts: [{ type: "text", text: "opa" }], metadata: { promptTokens: 14000, completionTokens: 1 } },
      ],
    }]));
  });
  await page.goto("/chat");
  await page.getByRole("button", { name: "Chats salvos" }).click();
  await page.getByRole("dialog").getByText("oitenta e tres").click();
  await page.getByRole("button", { name: "Compartilhar resultado" }).click();
  await expect(page.getByText("Resultado copiado!")).toBeVisible();
  await expect(page).toHaveTitle(/Levei o QI do Polvo de 100 a 83/);
});

test("a pagina tem titulo para leitor de tela", async ({ page }) => {
  await page.goto("/chat");
  await expect(page.getByRole("heading", { level: 1, name: "Papo com o Polvo" })).toHaveCount(1);
});
