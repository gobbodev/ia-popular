// Compara dois contratos OpenAPI do ponto de vista do site.
// `quebras`: o site atual pode falhar com esta API. `avisos`: a API tem algo que o site ainda nao usa.

const METODOS = ["get", "post", "put", "patch", "delete"];
const lista = (valor) => valor ?? [];

export function compararContratos(site, api) {
  const quebras = [];
  const avisos = [];

  const resolver = (doc, schema) => {
    let atual = schema ?? {};
    while (atual.$ref) atual = atual.$ref.slice(2).split("/").reduce((no, parte) => no?.[parte], doc) ?? {};
    return atual;
  };
  const variantes = (schema) => schema.oneOf ?? schema.anyOf;

  // `de` produz o valor e `para` precisa aceita-lo. Na resposta a API produz; no envio, o site.
  function aceita(de, docDe, para, docPara, onde, saida, vistos = []) {
    const a = resolver(docDe, de);
    const b = resolver(docPara, para);
    if (vistos.some(([x, y]) => x === a && y === b)) return;
    const pilha = [...vistos, [a, b]];

    if (variantes(a) || variantes(b)) {
      for (const [i, opcao] of (variantes(a) ?? [a]).entries()) {
        const erros = (variantes(b) ?? [b]).map((alvo) => {
          const parcial = [];
          aceita(opcao, docDe, alvo, docPara, onde, parcial, pilha);
          return parcial;
        });
        if (erros.every((e) => e.length > 0)) {
          const tipo = resolver(docDe, opcao).properties?.type?.enum?.join("|") ?? `opcao ${i + 1}`;
          saida.push(`${onde}: "${tipo}" nao e aceito do outro lado`);
        }
      }
      return;
    }

    if (b.type && a.type !== b.type && !(a.type === "integer" && b.type === "number")) {
      saida.push(`${onde}: tipo ${a.type ?? "livre"}, esperado ${b.type}`);
      return;
    }
    if (a.nullable && !b.nullable) saida.push(`${onde}: pode ser nulo`);
    if (b.enum) {
      const novos = a.enum ? a.enum.filter((valor) => !b.enum.includes(valor)) : ["qualquer valor"];
      if (novos.length > 0) saida.push(`${onde}: valor desconhecido (${novos.join(", ")})`);
    }
    for (const limite of ["maxLength", "maxItems", "maximum"]) {
      if (b[limite] !== undefined && !(a[limite] <= b[limite])) saida.push(`${onde}: ${limite} caiu para ${b[limite]}`);
    }
    for (const limite of ["minLength", "minItems", "minimum"]) {
      if (b[limite] !== undefined && !(a[limite] >= b[limite])) saida.push(`${onde}: ${limite} subiu para ${b[limite]}`);
    }
    if (b.pattern && a.pattern !== b.pattern) saida.push(`${onde}: formato (pattern) diferente`);

    if (b.items) aceita(a.items, docDe, b.items, docPara, `${onde}[]`, saida, pilha);
    for (const [nome, propriedade] of Object.entries(b.properties ?? {})) {
      const origem = a.properties?.[nome];
      const obrigatorio = lista(b.required).includes(nome);
      if (!origem) {
        if (obrigatorio) saida.push(`${onde}.${nome}: ausente`);
        continue;
      }
      if (obrigatorio && !lista(a.required).includes(nome)) saida.push(`${onde}.${nome}: deixou de ser garantido`);
      aceita(origem, docDe, propriedade, docPara, `${onde}.${nome}`, saida, pilha);
    }
    if (b.additionalProperties === false) {
      for (const nome of Object.keys(a.properties ?? {})) {
        if (!b.properties?.[nome]) saida.push(`${onde}.${nome}: campo recusado`);
      }
    }
  }

  // Campo opcional que o site le e a API deixou de ter tambem conta como quebra.
  function sumiu(siteSchema, apiSchema, onde, vistos = []) {
    const s = resolver(site, siteSchema);
    const p = resolver(api, apiSchema);
    if (vistos.includes(s) || variantes(s) || variantes(p)) return;
    const pilha = [...vistos, s];
    if (s.items) sumiu(s.items, p.items, `${onde}[]`, pilha);
    for (const [nome, propriedade] of Object.entries(s.properties ?? {})) {
      if (p.properties?.[nome]) sumiu(propriedade, p.properties[nome], `${onde}.${nome}`, pilha);
      else if (!lista(s.required).includes(nome)) quebras.push(`${onde}.${nome}: ausente`);
    }
    for (const nome of Object.keys(p.properties ?? {})) {
      if (!s.properties?.[nome]) avisos.push(`${onde}.${nome}: campo novo`);
    }
  }

  for (const [rota, item] of Object.entries(site.paths)) {
    for (const metodo of METODOS.filter((m) => item[m])) {
      const nome = `${metodo.toUpperCase()} ${rota}`;
      const doSite = item[metodo];
      const daApi = api.paths?.[rota]?.[metodo];
      if (!daApi) {
        quebras.push(`${nome}: rota ausente`);
        continue;
      }

      const parametros = (op) => new Map(lista(op.parameters).map((p) => [`${p.in}:${p.name}`, p]));
      const enviados = parametros(doSite);
      for (const [chave, parametro] of parametros(daApi)) {
        const enviado = enviados.get(chave);
        if (enviado) aceita(enviado.schema, site, parametro.schema, api, `${nome} ${chave}`, quebras);
        if (parametro.required && !enviado?.required) quebras.push(`${nome} ${chave}: passou a ser obrigatorio`);
      }
      for (const chave of enviados.keys()) {
        if (!parametros(daApi).has(chave)) quebras.push(`${nome} ${chave}: parametro ausente`);
      }

      const corpo = (op) => op.requestBody?.content?.["application/json"]?.schema;
      if (corpo(daApi)) aceita(corpo(doSite), site, corpo(daApi), api, `${nome} envio`, quebras);

      for (const [status, resposta] of Object.entries(doSite.responses ?? {})) {
        for (const [tipo, conteudo] of Object.entries(resposta.content ?? {})) {
          const servido = daApi.responses?.[status]?.content?.[tipo];
          const onde = `${nome} ${status}`;
          if (!servido) {
            quebras.push(`${onde}: resposta ${tipo} ausente`);
            continue;
          }
          aceita(servido.schema, api, conteudo.schema, site, onde, quebras);
          sumiu(conteudo.schema, servido.schema, onde);
          for (const [evento, schema] of Object.entries(conteudo["x-sse-events"] ?? {})) {
            const emitido = servido["x-sse-events"]?.[evento];
            if (emitido) aceita(emitido, api, schema, site, `${onde} evento ${evento}`, quebras);
            else quebras.push(`${onde} evento ${evento}: ausente`);
          }
        }
      }
    }
  }
  for (const [rota, item] of Object.entries(api.paths ?? {})) {
    for (const metodo of METODOS.filter((m) => item[m] && !site.paths[rota]?.[m])) {
      avisos.push(`${metodo.toUpperCase()} ${rota}: rota nova`);
    }
  }
  return { quebras: [...new Set(quebras)], avisos: [...new Set(avisos)] };
}
