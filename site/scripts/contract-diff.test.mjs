import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { compararContratos } from "./contract-diff.mjs";

const contrato = JSON.parse(readFileSync(new URL("../openapi.public.json", import.meta.url), "utf8"));
const status = (doc) => doc.paths["/v1/status"].get.responses["200"].content["application/json"].schema;
const envio = (doc) => doc.paths["/v1/chat/stream"].post.requestBody.content["application/json"].schema;
const eventos = (doc) =>
  doc.paths["/v1/chat/stream"].post.responses["200"].content["text/event-stream"]["x-sse-events"].message.oneOf;

/** Compara o contrato real com uma copia dele alterada, como se fosse a API em producao. */
function comApi(mudar) {
  const api = structuredClone(contrato);
  mudar(api);
  return compararContratos(contrato, api);
}
const quebra = (nome, mudar, trecho) =>
  test(`quebra: ${nome}`, () => {
    const { quebras } = comApi(mudar);
    assert.ok(quebras.some((q) => q.includes(trecho)), `esperava "${trecho}" em ${JSON.stringify(quebras)}`);
  });
const passa = (nome, mudar, aviso) =>
  test(`passa: ${nome}`, () => {
    const { quebras, avisos } = comApi(mudar);
    assert.deepEqual(quebras, []);
    if (aviso) assert.ok(avisos.some((a) => a.includes(aviso)), JSON.stringify(avisos));
  });

test("contrato igual nao gera nada", () => {
  assert.deepEqual(comApi(() => {}), { quebras: [], avisos: [] });
});

quebra("rota removida", (d) => delete d.paths["/v1/ads"], "GET /v1/ads: rota ausente");
quebra("campo removido", (d) => {
  delete status(d).properties.gpuStatus;
  status(d).required = status(d).required.filter((c) => c !== "gpuStatus");
}, "gpuStatus: ausente");
quebra("campo interno removido", (d) => delete status(d).properties.limits.properties.messagesPerDay, "limits.messagesPerDay");
quebra("campo que virou opcional", (d) => {
  status(d).required = status(d).required.filter((c) => c !== "chatEnabled");
}, "chatEnabled: deixou de ser garantido");
quebra("tipo trocado", (d) => (status(d).properties.chatEnabled = { type: "string" }), "chatEnabled: tipo string");
quebra("campo que passou a aceitar nulo", (d) => (status(d).properties.modelVersion.nullable = true), "modelVersion: pode ser nulo");
quebra("estado novo que o site nao conhece", (d) => status(d).properties.gpuStatus.enum.push("pausada"), "pausada");
quebra("evento novo no chat", (d) => {
  eventos(d).push({ type: "object", required: ["type"], properties: { type: { type: "string", enum: ["ferramenta"] } } });
}, "ferramenta");
quebra("evento do chat sem um campo", (d) => {
  const delta = eventos(d).find((e) => e.properties.type.enum[0] === "text-delta");
  delete delta.properties.delta;
  delta.required = ["type", "id"];
}, "text-delta");
quebra("envio com campo novo obrigatorio", (d) => {
  envio(d).properties.idioma = { type: "string" };
  envio(d).required.push("idioma");
}, "envio.idioma: ausente");
quebra("parametro novo obrigatorio", (d) => {
  d.paths["/v1/status"].get.parameters = [{ in: "query", name: "regiao", required: true, schema: { type: "string" } }];
}, "query:regiao: passou a ser obrigatorio");

passa("rota nova", (d) => (d.paths["/v1/fila"] = { get: { responses: {} } }), "GET /v1/fila: rota nova");
passa("campo novo na resposta", (d) => (status(d).properties.fila = { type: "number" }), "fila: campo novo");
passa("campo novo opcional no envio", (d) => (envio(d).properties.idioma = { type: "string" }));
