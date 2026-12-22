# llama-server local na GPU: plano

> Descartada em 2026-12-22, sem execução: o PR #3 removeu o `llama-server` local, e o vLLM ficou como único caminho. As descobertas continuam válidas.

## Plano inicial (proposta)

Objetivo: fazer o `src/run_llama_local.sh` usar a GPU e avisar quando não conseguir.

Limites:
- Só `modelo/`. O `llama-server` é a alternativa local; a produção usa vLLM e não muda.
- Sem instalar CUDA no sistema nem recompilar o llama.cpp: as bibliotecas necessárias já existem no WSL2.
- `run_vllm_local.sh` fica como está.

Critérios de aceite:
- Aberto pelo script, o log do `llama-server` mostra as camadas do modelo na `CUDA0`.
- Sem as bibliotecas ou sem GPU, o script diz isso com clareza, em vez de cair para a CPU em silêncio.
- `bash src/run_eval_serving.sh llama` termina as 24 perguntas com a GPU em uso.

Itens:
- P01. Apontar `LD_LIBRARY_PATH`, só para o processo do `llama-server`, para as bibliotecas CUDA 13 que já existem no `.venv-serve`, com variável para trocar o caminho.
- P02. Antes de subir, conferir os dispositivos com `llama-server --list-devices` e tratar o caso sem GPU.
- P03. Repetir a avaliação do `Q4_K_M` e corrigir os números de velocidade.

## Plano real (vigente)

Copiado do plano inicial quando a execução começar.

## Decisões

Nenhuma.

## Descobertas

- F01. O binário tem suporte a CUDA (`libggml-cuda.so` ao lado dele), mas não encontra `libcudart.so.13`, `libcublas.so.13` e `libcublasLt.so.13`. O llama.cpp ignora a falha e segue na CPU, mesmo com `-ngl 99`. Verificado em 2026-12-22 com `ldd` e `--list-devices`, que não lista nenhuma placa.
- F02. Com `LD_LIBRARY_PATH=~/ia-do-polvo/.venv-serve/lib/python3.12/site-packages/nvidia/cu13/lib`, o mesmo binário lista a RTX 4070 Ti Super. Verificado em 2026-12-22; o modelo ainda não foi carregado desse jeito pelo script.
- F03. A avaliação de 2026-12-20 rodou na CPU: `23,1 tok/s` em `reports/eval-bolt-e4b-v1.31-llama-q4km-summary.json`. Pelo Unsloth Studio, que usa a GPU, o mesmo GGUF fez `109,9 tok/s` em uma resposta de 81 tokens. As notas de estilo do relatório continuam válidas; as de velocidade, não.
- F04. O campo `max_nvidia_smi_used_mib` desse relatório marca 13.742 MiB, mas mede a placa inteira, não o processo. Não serve como prova de uso da GPU.
