# llama-server local na GPU: execução

## Onda 1: base
- [ ] T01 → P01, P02. Ajustar o script. Território: `modelo/src/run_llama_local.sh`. Verificar: log com as camadas na `CUDA0`; com um caminho de bibliotecas inválido, o aviso aparece.

## Onda 2: integração (depende de T01)
- [ ] T02 → P03. Repetir a avaliação. Território: `modelo/reports/eval-bolt-e4b-v1.31-llama-q4km-*`. Verificar: 24 respostas, com a GPU confirmada no log.

## Fechamento

- 2026-12-22: descartada sem execução. Os scripts citados saíram no PR #3.
