#!/usr/bin/env node
/**
 * Gerador open-source de contrato OpenAPI + tipos TypeScript (HTTP + SSE `x-sse-events`).
 *
 * Zero dependencia de pacotes privados.
 *
 * Fontes suportadas (em ordem de prioridade):
 *   1. `SWAGGER_URL=http://localhost:3333/swagger/doc` -> baixa o JSON e atualiza `openapi.public.json`
 *   2. `SWAGGER_FILE=../caminho/openapi.json`         -> le o arquivo e atualiza `openapi.public.json`
 *   3. `--sync-from-backend`                          -> roda `bun run openapi:public` no diretorio `POLVO_BACKEND_DIR` (se existir)
 *   4. Default                                        -> usa `./openapi.public.json` versionado no repo
 *
 * Saidas geradas:
 *   - `src/lib/api/generated/schema.d.ts` (rotas HTTP via `openapi-typescript`)
 *   - `src/lib/api/generated/sse.d.ts`    (mapa tipado `SseEventsByPath` gerado a partir de `x-sse-events`)
 */

import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import openapiTS, { astToString } from "openapi-typescript";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, "..");
const DEFAULT_SPEC_PATH = path.join(SITE_ROOT, "openapi.public.json");
const GENERATED_DIR = path.join(SITE_ROOT, "src", "lib", "api", "generated");
const SCHEMA_OUT = path.join(GENERATED_DIR, "schema.d.ts");
const SSE_OUT = path.join(GENERATED_DIR, "sse.d.ts");

const EXCLUDED_PREFIXES = ["/v1/admin"];
const HTTP_METHODS = ["get", "post", "put", "patch", "delete"];

function sortKeysDeep(value) {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value && typeof value === "object") {
    const out = {};
    for (const key of Object.keys(value).sort()) {
      out[key] = sortKeysDeep(value[key]);
    }
    return out;
  }
  return value;
}

function stripExcludedPaths(doc) {
  if (!doc || typeof doc !== "object" || !doc.paths) return doc;
  const filteredPaths = {};
  for (const [routePath, pathItem] of Object.entries(doc.paths)) {
    const excluded = EXCLUDED_PREFIXES.some(
      (prefix) => routePath === prefix || routePath.startsWith(`${prefix}/`),
    );
    if (!excluded) filteredPaths[routePath] = pathItem;
  }
  return sortKeysDeep({ ...doc, paths: filteredPaths });
}

async function loadSpec() {
  const args = new Set(process.argv.slice(2));

  if (args.has("--sync-from-backend")) {
    const backendDir = process.env.POLVO_BACKEND_DIR?.trim()
      ? path.resolve(SITE_ROOT, process.env.POLVO_BACKEND_DIR.trim())
      : null;
    if (backendDir && fs.existsSync(path.join(backendDir, "package.json"))) {
      console.log(`[api:generate] Sincronizando OpenAPI publico a partir de ${backendDir}...`);
      execSync("bun run openapi:public", { cwd: backendDir, stdio: "inherit" });
    } else {
      console.warn(
        `[api:generate] Backend local nao configurado (POLVO_BACKEND_DIR); usando ${DEFAULT_SPEC_PATH}.`,
      );
    }
  }

  const swaggerUrl = process.env.SWAGGER_URL?.trim();
  const swaggerFile = process.env.SWAGGER_FILE?.trim();

  if (swaggerUrl) {
    console.log(`[api:generate] Baixando OpenAPI de ${swaggerUrl}...`);
    const res = await fetch(swaggerUrl);
    if (!res.ok) {
      throw new Error(`Falha ao baixar OpenAPI (${res.status} ${res.statusText})`);
    }
    const raw = await res.json();
    const cleaned = stripExcludedPaths(raw);
    fs.writeFileSync(DEFAULT_SPEC_PATH, `${JSON.stringify(cleaned, null, 2)}\n`, "utf8");
    console.log(`[api:generate] Atualizado ${path.relative(SITE_ROOT, DEFAULT_SPEC_PATH)}`);
    return cleaned;
  }

  if (swaggerFile) {
    const resolved = path.resolve(SITE_ROOT, swaggerFile);
    console.log(`[api:generate] Lendo OpenAPI de ${resolved}...`);
    const raw = JSON.parse(fs.readFileSync(resolved, "utf8"));
    const cleaned = stripExcludedPaths(raw);
    fs.writeFileSync(DEFAULT_SPEC_PATH, `${JSON.stringify(cleaned, null, 2)}\n`, "utf8");
    console.log(`[api:generate] Atualizado ${path.relative(SITE_ROOT, DEFAULT_SPEC_PATH)}`);
    return cleaned;
  }

  if (!fs.existsSync(DEFAULT_SPEC_PATH)) {
    throw new Error(
      `Arquivo ${DEFAULT_SPEC_PATH} nao encontrado. Defina SWAGGER_URL, SWAGGER_FILE ou rode \`bun run openapi:public\` na API.`,
    );
  }

  console.log(`[api:generate] Lendo contrato local ${path.relative(SITE_ROOT, DEFAULT_SPEC_PATH)}`);
  return JSON.parse(fs.readFileSync(DEFAULT_SPEC_PATH, "utf8"));
}

function resolveRef(doc, ref) {
  if (typeof ref !== "string" || !ref.startsWith("#/")) return null;
  const parts = ref
    .slice(2)
    .split("/")
    .map((p) => p.replace(/~1/g, "/").replace(/~0/g, "~"));
  let current = doc;
  for (const part of parts) {
    if (!current || typeof current !== "object" || !(part in current)) return null;
    current = current[part];
  }
  return current;
}

function jsonSchemaToTs(schema, doc, indent = 0) {
  if (!schema || typeof schema !== "object") return "unknown";

  if (schema.$ref) {
    const resolved = resolveRef(doc, schema.$ref);
    return resolved ? jsonSchemaToTs(resolved, doc, indent) : "unknown";
  }

  let baseType;

  if (Object.prototype.hasOwnProperty.call(schema, "const")) {
    baseType = JSON.stringify(schema.const);
  } else if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    baseType = schema.enum.map((v) => JSON.stringify(v)).join(" | ");
  } else if (Array.isArray(schema.oneOf) && schema.oneOf.length > 0) {
    baseType = schema.oneOf.map((s) => `(${jsonSchemaToTs(s, doc, indent)})`).join(" | ");
  } else if (Array.isArray(schema.anyOf) && schema.anyOf.length > 0) {
    baseType = schema.anyOf.map((s) => `(${jsonSchemaToTs(s, doc, indent)})`).join(" | ");
  } else if (Array.isArray(schema.allOf) && schema.allOf.length > 0) {
    baseType = schema.allOf.map((s) => `(${jsonSchemaToTs(s, doc, indent)})`).join(" & ");
  } else if (Array.isArray(schema.type)) {
    baseType = schema.type
      .map((t) => jsonSchemaToTs({ ...schema, type: t }, doc, indent))
      .join(" | ");
  } else if (schema.type === "string") {
    baseType = "string";
  } else if (schema.type === "number" || schema.type === "integer") {
    baseType = "number";
  } else if (schema.type === "boolean") {
    baseType = "boolean";
  } else if (schema.type === "null") {
    baseType = "null";
  } else if (schema.type === "array") {
    const itemType = jsonSchemaToTs(schema.items, doc, indent);
    baseType = `Array<${itemType}>`;
  } else if (schema.type === "object" || schema.properties) {
    const props = schema.properties ?? {};
    const required = new Set(Array.isArray(schema.required) ? schema.required : []);
    const keys = Object.keys(props).sort();
    if (keys.length === 0) {
      if (schema.additionalProperties && typeof schema.additionalProperties === "object") {
        baseType = `Record<string, ${jsonSchemaToTs(schema.additionalProperties, doc, indent)}>`;
      } else {
        baseType = "Record<string, unknown>";
      }
    } else {
      const pad = "  ".repeat(indent + 1);
      const closePad = "  ".repeat(indent);
      const lines = keys.map((key) => {
        const opt = required.has(key) ? "" : "?";
        const safeKey = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : JSON.stringify(key);
        return `${pad}${safeKey}${opt}: ${jsonSchemaToTs(props[key], doc, indent + 1)};`;
      });
      baseType = `{\n${lines.join("\n")}\n${closePad}}`;
    }
  } else {
    baseType = "unknown";
  }

  if (schema.nullable === true && !baseType.includes("null")) {
    return `${baseType} | null`;
  }
  return baseType;
}

function generateSseTypes(doc) {
  const entries = [];
  const paths = doc?.paths ?? {};

  for (const routePath of Object.keys(paths).sort()) {
    const pathItem = paths[routePath];
    if (!pathItem || typeof pathItem !== "object") continue;

    const methodEntries = [];
    for (const method of HTTP_METHODS) {
      const operation = pathItem[method];
      const okResp = operation?.responses?.["200"];
      const sseEvents =
        okResp?.content?.["text/event-stream"]?.["x-sse-events"] ?? okResp?.["x-sse-events"];
      if (!sseEvents || typeof sseEvents !== "object") continue;

      const eventLines = Object.keys(sseEvents)
        .sort()
        .map((eventName) => {
          const safeEvent = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(eventName)
            ? eventName
            : JSON.stringify(eventName);
          const tsType = jsonSchemaToTs(sseEvents[eventName], doc, 3);
          return `      ${safeEvent}: ${tsType};`;
        });

      methodEntries.push(`    ${method}: {\n${eventLines.join("\n")}\n    };`);
    }

    if (methodEntries.length > 0) {
      entries.push(`  ${JSON.stringify(routePath)}: {\n${methodEntries.join("\n")}\n  };`);
    }
  }

  const body = entries.length > 0 ? `{\n${entries.join("\n")}\n}` : "Record<never, never>";

  return [
    "/**",
    " * Arquivo gerado automaticamente por `scripts/generate-api.mjs` a partir de `x-sse-events`",
    " * no contrato OpenAPI publico. Nao edite manualmente.",
    " */",
    "",
    `export interface SseEventsByPath ${body}`,
    "",
    "export type SsePath = keyof SseEventsByPath;",
    "",
    "export type SseMethodForPath<P extends SsePath> = keyof SseEventsByPath[P];",
    "",
    "export type SseEventMap<",
    "  P extends SsePath,",
    "  M extends SseMethodForPath<P>,",
    "> = SseEventsByPath[P][M];",
    "",
  ].join("\n");
}

async function main() {
  const doc = await loadSpec();
  fs.mkdirSync(GENERATED_DIR, { recursive: true });

  const ast = await openapiTS(doc);
  const header = [
    "/**",
    " * Arquivo gerado automaticamente por `scripts/generate-api.mjs`.",
    " * Nao edite manualmente — rode `bun run api:generate` (ou `npm run api:generate`).",
    " */",
    "",
  ].join("\n");
  fs.writeFileSync(SCHEMA_OUT, `${header}${astToString(ast)}`, "utf8");

  const sseTs = generateSseTypes(doc);
  fs.writeFileSync(SSE_OUT, sseTs, "utf8");

  console.log(`[api:generate] Gerado ${path.relative(SITE_ROOT, SCHEMA_OUT)}`);
  console.log(`[api:generate] Gerado ${path.relative(SITE_ROOT, SSE_OUT)}`);
}

main().catch((err) => {
  console.error("[api:generate] Erro:", err);
  process.exit(1);
});
