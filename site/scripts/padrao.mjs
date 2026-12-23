// Regra unica dos nomes de branch, commit e PR. O Husky e a pipeline usam este arquivo.
//   commit <arquivo>   confere a mensagem do commit
//   push               confere as branches enviadas (lidas da entrada padrao)
//   pr                 confere BRANCH e TITULO, vindos do GitHub Actions
import { readFileSync } from "node:fs";

const TIPOS = "feat|fix|refactor|docs|test|ci|chore";
// As formas "revert" sao as que o botao Revert do GitHub cria. "stage-1" e a branch fixa de staging.
const BRANCH = new RegExp(`^((${TIPOS})/[a-z0-9]+(-[a-z0-9]+)*|stage-1|revert-\\d+-.+)$`);
const TITULO = new RegExp(`^((${TIPOS})(\\([a-z0-9-]+(,[a-z0-9-]+)*\\))?!?: \\S.*|Revert ".+)$`);
const AUTOMATICO = /^(Merge|fixup!|squash!) /;

const erros = [];
const branch = (nome) => {
  if (!BRANCH.test(nome)) erros.push(`Branch fora do padrao: "${nome}". Use tipo/descricao-curta, como feat/limite-diario.`);
};
const titulo = (texto, origem) => {
  if (!TITULO.test(texto)) erros.push(`${origem} fora do padrao: "${texto}". Use tipo(area): descricao, como fix(chat): corrige a rolagem.`);
};

const [modo, arquivo] = process.argv.slice(2);
if (modo === "commit") {
  const linha = readFileSync(arquivo, "utf8").split(/\r?\n/).find((l) => l.trim() && !l.startsWith("#")) ?? "";
  if (!AUTOMATICO.test(linha)) titulo(linha, "Commit");
} else if (modo === "push") {
  for (const linha of readFileSync(0, "utf8").split("\n").filter(Boolean)) {
    const [, sha, destino] = linha.split(" ");
    if (destino === "refs/heads/main") erros.push("Push direto na main. Abra um PR.");
    else if (destino === "refs/heads/stage-1" && /^0+$/.test(sha)) erros.push("A stage-1 e permanente e nao pode ser apagada.");
    else if (destino.startsWith("refs/heads/") && !/^0+$/.test(sha)) branch(destino.slice("refs/heads/".length));
  }
} else if (modo === "pr") {
  branch(process.env.BRANCH ?? "");
  titulo(process.env.TITULO ?? "", "Titulo do PR");
} else {
  erros.push("Uso: padrao.mjs commit <arquivo> | push | pr");
}

if (erros.length > 0) {
  console.error([...erros, `Tipos: ${TIPOS.replaceAll("|", ", ")}. Detalhes no CONTRIBUTING.md.`].join("\n"));
  process.exit(1);
}
