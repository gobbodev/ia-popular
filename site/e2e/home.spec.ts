import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page, request }) => {
  await request.post("http://127.0.0.1:3199/_cenario", { data: {} });
  await page.goto("/");
});

test("leva ao chat", async ({ page }) => {
  await page.getByRole("link", { name: "Falar com o Polvo" }).click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.getByRole("textbox", { name: "Mensagem para o Polvo" })).toBeEnabled();
});

test("atalho do cabeçalho leva ao chat sem abrir o menu", async ({ page }) => {
  const atalho = page.getByRole("banner").getByRole("link", { name: "Abrir chat do Polvo" });
  await expect(atalho).toBeVisible();
  await atalho.click();
  await expect(page).toHaveURL(/\/chat$/);
});

test("o cabeçalho acompanha a rolagem e o rodapé volta ao topo", async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const header = page.getByRole("banner");
  if (isMobile) await header.getByRole("button", { name: "Abrir menu" }).click();
  const game = header.locator('a[href="#evolucao"]');
  await game.click();
  await expect(game).toHaveAttribute("aria-current", "location");
  await expect(header).toHaveAttribute("data-compact", "true");
  await expect(header.getByRole("link", { name: "Abrir chat do Polvo" })).toBeInViewport();
  const back = page.getByRole("contentinfo").getByRole("link", { name: "Voltar ao topo" });
  await back.scrollIntoViewIfNeeded();
  await expect(header).toBeInViewport();
  await back.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(header).toHaveAttribute("data-compact", "false");
});

test("menu do celular abre, fecha com Esc e ao escolher um link", async ({ page, isMobile }) => {
  test.skip(!isMobile, "no computador os links ficam sempre visiveis");
  const link = page.getByRole("link", { name: "Jogo da memória" });
  await expect(link).toBeHidden();
  await page.getByRole("button", { name: "Abrir menu" }).click();
  await expect(link).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(link).toBeHidden();
  await page.getByRole("button", { name: "Abrir menu" }).click();
  await link.click();
  await expect(page).toHaveURL(/#evolucao$/);
  await expect(page.getByRole("button", { name: "Abrir menu" })).toBeVisible();
});

test("perguntas abrem e o video inicia em 1,25x a cada clique", async ({ page }) => {
  await page.route("https://www.youtube-nocookie.com/**", (route) => route.fulfill({ body: "" }));
  await page.route("https://www.youtube.com/iframe_api", (route) => route.fulfill({
    contentType: "application/javascript",
    body: `window.YT = {
      ready: callback => callback(),
      Player: class {
        constructor(frame, { events }) {
          events.onReady({ target: { setPlaybackRate: rate => frame.dataset.rate = rate } });
        }
        destroy() {}
      }
    };`,
  }));
  const resposta = page.getByText("Ela pediu uma prova de amor.");
  const pergunta = page.getByRole("button", { name: "Quem é Letícia?" });
  await expect(pergunta).toHaveAttribute("aria-expanded", "false");
  await pergunta.click();
  await expect(pergunta).toHaveAttribute("aria-expanded", "true");
  await expect(resposta).toBeVisible();

  const frame = page.locator("iframe");
  const link = page.getByRole("link", { name: /Ver trecho no YouTube/ });
  await expect(link).toHaveAttribute("href", "https://www.youtube.com/shorts/aDZblHQFNfE");
  await expect(page.locator('script[src="https://www.youtube.com/iframe_api"]')).toHaveCount(0);
  await expect(frame).toHaveCount(0);
  for (let abertura = 0; abertura < 2; abertura++) {
    await page.getByRole("button", { name: /^Assistir ao trecho/ }).click();
    await expect(frame).toHaveAttribute("src", /^https:\/\/www\.youtube-nocookie\.com\/embed\/aDZblHQFNfE\?.*enablejsapi=1/);
    await expect(frame).toHaveAttribute("data-rate", "1.25");
    await page.getByRole("button", { name: /Fechar vídeo/ }).click();
    await expect(frame).toHaveCount(0);
  }
});

const CARTAS = ["Polvo", "Chapéu", "Brasil"];

/** Joga uma fase: anota as cartas mostradas e responde certo ou errado. */
async function jogarFase(page: Page, tamanho: number, acertar: boolean) {
  const vistas: string[] = [];
  for (let i = 1; i <= tamanho; i++) {
    const carta = page.getByText(new RegExp(`^${i}/${tamanho} · `));
    vistas.push((await carta.innerText()).split(" · ")[1]);
    await page.getByRole("button", { name: i === tamanho ? "Responder" : "Próxima carta" }).click();
  }
  const pergunta = await page.getByText(/^Qual era a \d+ª carta\?$/).innerText();
  const certa = vistas[Number(pergunta.match(/\d+/)![0]) - 1];
  const escolha = acertar ? certa : CARTAS.find((carta) => carta !== certa)!;
  await page.getByRole("button", { name: escolha, exact: true }).click();
  return certa;
}

test("jogo da memoria: cinco fases certas mantem o QI em 100", async ({ page }) => {
  await page.getByRole("button", { name: "Jogar", exact: true }).click();
  for (const tamanho of [3, 4, 5, 6]) {
    const certa = await jogarFase(page, tamanho, true);
    await expect(page.getByText(new RegExp(`^Acertou! A \\d+ª carta era ${certa}\\.$`))).toBeVisible();
    await page.getByRole("button", { name: "Próxima fase" }).click();
  }
  await jogarFase(page, 7, true);
  await expect(page.getByText("Fim de jogo")).toBeVisible();
  await expect(page.getByText("5 acertos · 0 erros")).toBeVisible();
  await expect(page.getByRole("img", { name: /Placar atual de 100 pontos/ })).toBeVisible();
});

test("jogo da memoria: cada erro baixa o QI ate 83, e jogar de novo zera", async ({ page }) => {
  await page.getByRole("button", { name: "Jogar", exact: true }).click();
  const placar = (pontos: number) => page.getByRole("img", { name: new RegExp(`Placar atual de ${pontos} pontos`) });
  for (const [tamanho, pontos] of [[3, 94], [4, 88], [5, 83], [6, 83]]) {
    await jogarFase(page, tamanho, false);
    await expect(page.getByText(/^Quase! A \d+ª carta era /)).toBeVisible();
    await expect(placar(pontos)).toBeVisible();
    await page.getByRole("button", { name: "Próxima fase" }).click();
  }
  await jogarFase(page, 7, true);
  await expect(page.getByText("1 acerto · 4 erros")).toBeVisible();
  await page.getByRole("button", { name: "Jogar de novo" }).click();
  await expect(placar(100)).toBeVisible();
  await expect(page.getByText("Fase 1 de 5")).toBeVisible();
});

test("VPN: o Polvo fica taxado nas duas paginas, mesmo depois de recarregar", async ({ page, request }) => {
  await request.post("http://127.0.0.1:3199/_cenario", { data: { status: { vpnDetected: true } } });
  const taxado = page.getByRole("img", { name: /finca a placa vermelha TAXADO/ });
  await page.reload();
  await expect(taxado).toBeVisible();
  await expect(page.getByRole("img", { name: /Placar atual de 83 pontos/ })).toBeVisible();

  // A trava fica no navegador, mesmo que a API deixe de ver a VPN.
  await request.post("http://127.0.0.1:3199/_cenario", { data: {} });
  await page.reload();
  await expect(taxado).toBeVisible();
  await page.goto("/chat");
  await expect(taxado).toBeVisible();
  await expect(page.getByText("Cota reduzida para 1.300 tokens")).toBeVisible();
});

test.describe("so com o teclado", () => {
  test("Tab oferece pular o menu", async ({ page }) => {
    const atalho = page.getByRole("link", { name: "Pular para o conteúdo" });
    await page.keyboard.press("Tab");
    await expect(atalho).toBeFocused();
    await expect(atalho).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Falar com o Polvo" })).toBeFocused();
  });

  test("o jogo nao perde o foco entre a pergunta e a resposta", async ({ page }) => {
    // Abrir a pagina nao puxa o foco para o jogo.
    await expect(page.locator(":focus")).toHaveCount(0);
    await page.getByRole("button", { name: "Jogar", exact: true }).focus();
    await page.keyboard.press("Enter");
    for (const botao of ["Próxima carta", "Próxima carta", "Responder"]) {
      await expect(page.getByRole("button", { name: botao })).toBeFocused();
      await page.keyboard.press("Enter");
    }
    await expect(page.getByRole("group", { name: "Escolha a carta" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Polvo", exact: true })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Próxima fase" })).toBeFocused();
  });

  test("Esc no menu do celular devolve o foco ao botao", async ({ page, isMobile }) => {
    test.skip(!isMobile, "no computador nao ha botao de menu");
    await page.getByRole("button", { name: "Abrir menu" }).click();
    await page.getByRole("link", { name: "Inspiração" }).focus();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Abrir menu" })).toBeFocused();
  });
});
