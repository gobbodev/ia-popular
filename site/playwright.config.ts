import { defineConfig, devices } from "@playwright/test";

const API_PORT = 3199;
const SITE_PORT = 3198;

// Site compilado de verdade contra uma API falsa (`e2e/api-falsa.mjs`).
export default defineConfig({
  testDir: "e2e",
  // A API falsa guarda um cenario por vez.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  // Sem nova tentativa: teste instavel tem de aparecer.
  retries: 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: `http://localhost:${SITE_PORT}`,
    locale: "pt-BR",
    trace: "retain-on-failure",
    // Pula a animacao de 4,7 s que acorda o Polvo. O teste dela liga o movimento de volta.
    contextOptions: { reducedMotion: "reduce" },
  },
  projects: [
    { name: "computador", use: { ...devices["Desktop Chrome"] } },
    { name: "celular", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: "node e2e/api-falsa.mjs",
      url: `http://127.0.0.1:${API_PORT}/_pedidos`,
      env: { PORT: String(API_PORT) },
    },
    {
      command: `npm run build && npm run start -- -p ${SITE_PORT}`,
      url: `http://localhost:${SITE_PORT}/chat`,
      timeout: 240_000,
      env: {
        POLVO_API_URL: `http://127.0.0.1:${API_PORT}`,
        POLVO_INTERNAL_PROXY_SECRET: "segredo-dos-testes",
        // So liga o captcha; o script da Cloudflare e trocado por um falso no teste.
        NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
      },
    },
  ],
});
