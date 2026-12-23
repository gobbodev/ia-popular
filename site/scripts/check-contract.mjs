// Confere se a API em producao atende o contrato que este site le (`openapi.public.json`).
//   node scripts/check-contract.mjs            usa o site em producao
//   CONTRACT_URL=... npm run contract:check    usa outro endereco, como um preview
import { readFileSync } from "node:fs";
import { compararContratos } from "./contract-diff.mjs";

const url = process.env.CONTRACT_URL?.trim() || "https://www.iapopular.com/api/contract";
const actions = Boolean(process.env.GITHUB_ACTIONS);
const site = JSON.parse(readFileSync(new URL("../openapi.public.json", import.meta.url), "utf8"));

async function baixar(tentativas = 3) {
  for (let i = 1; ; i++) {
    try {
      const resposta = await fetch(url, { signal: AbortSignal.timeout(15_000) });
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      const contrato = await resposta.json();
      if (!contrato.paths) throw new Error("resposta sem rotas");
      return contrato;
    } catch (error) {
      if (i === tentativas) throw error;
      await new Promise((ok) => setTimeout(ok, 5_000));
    }
  }
}

let api;
try {
  api = await baixar();
} catch (error) {
  console.error(`Nao consegui ler o contrato da API em producao: ${error.message}`);
  process.exit(1);
}

const { quebras, avisos } = compararContratos(site, api);
for (const aviso of avisos) console.log(`${actions ? "::warning::" : "aviso: "}${aviso}`);
for (const quebra of quebras) console.error(`${actions ? "::error::" : "quebra: "}${quebra}`);
if (quebras.length > 0) {
  console.error("A API em producao nao atende o contrato deste site. Publique a API antes ou atualize o openapi.public.json.");
  process.exit(1);
}
console.log(`Contrato compativel: ${Object.keys(site.paths).length} rotas conferidas, ${avisos.length} avisos.`);
