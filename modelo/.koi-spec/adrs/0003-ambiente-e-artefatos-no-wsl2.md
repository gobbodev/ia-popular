# 0003: ambiente e artefatos no WSL2

- Data: 2026-12-19 (registrado em 2026-12-22)
- Status: accepted
- Origem: plano do MVP
- Plano: [MVP](../implementations/archived/mvp/plan.md), D03

## Contexto

O desenvolvimento é no Windows, mas treino e serving dependem de ferramentas Linux e leem arquivos de vários GB.

## Decisão

Python, caches, dados, checkpoints e pesos ficam no sistema de arquivos do WSL2, em `~/ia-do-polvo`. O repositório, no Windows, guarda só código, configs, documentos e resumos.

## Alternativas

Não registradas na época.

## Consequências

- Os scripts trabalham com duas raízes: `PROJECT_ROOT`, no WSL2, e `WIN_ROOT`, que é `modelo/`.
- Pesos e dados não estão no git. Um clone novo precisa gerar o dataset e treinar, ou receber os artefatos por outro meio.

## Referências

- `modelo/configs/env.sh`
