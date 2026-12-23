import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page, request }) => {
  await request.post("http://127.0.0.1:3199/_cenario", { data: {} });
  await page.goto("/");
});

test("leva ao chat", async ({ page }) => {
  await page.getByRole("link", { name: "Falar com o Polvo" }).click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.getByRole("textbox", { name: "Mensagem para o Polvo" })).toBeEnabled();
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

test("perguntas abrem e o video so carrega depois do clique", async ({ page }) => {
  await page.route("https://www.youtube-nocookie.com/**", (route) => route.fulfill({ body: "" }));
  const resposta = page.getByText("Ela pediu uma prova de amor.");
  const pergunta = page.getByRole("button", { name: "Quem é Letícia?" });
  await expect(pergunta).toHaveAttribute("aria-expanded", "false");
  await pergunta.click();
  await expect(pergunta).toHaveAttribute("aria-expanded", "true");
  await expect(resposta).toBeVisible();

  await expect(page.locator("iframe")).toHaveCount(0);
  await page.getByRole("button", { name: /^Assistir ao trecho/ }).click();
  await expect(page.locator("iframe")).toHaveCount(1);
  await page.getByRole("button", { name: /Fechar vídeo/ }).click();
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("jogo da memoria comeca", async ({ page }) => {
  await page.getByRole("button", { name: "Jogar", exact: true }).click();
  await expect(page.getByText(/^1\/3 · /)).toBeVisible();
});
