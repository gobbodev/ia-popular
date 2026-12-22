# 0005: merge em BF16 e serving em FP8 no vLLM

- Data: 2026-12-20 (registrado em 2026-12-22)
- Status: accepted
- Origem: plano do MVP e notas técnicas de 2026-12-20
- Plano: [MVP](../implementations/archived/mvp/plan.md), D05, T06b e T08

## Contexto

O treino é em 4 bits, mas a produção atende vários usuários ao mesmo tempo em uma L4 de 24 GB. Há uma única persona, então não é preciso trocar de adaptador por requisição.

## Decisão

- O LoRA é somado ao modelo base original em BF16, nunca ao modelo carregado em 4 bits, que acumularia erro.
- O resultado é servido pelo vLLM com pesos e KV cache em FP8.
- Contexto máximo de 64K em produção e 32K na GPU local.

## Alternativas

- GGUF `Q4_K_M` no `llama-server`: continua como opção local. É leve para um usuário, mas a L4 não tem aceleração nativa para 4 bits.
- LoRA carregado à parte no vLLM: custo por requisição sem ganho, com uma persona só.
- SGLang: a vantagem dele é reaproveitar prefixo comum, que aqui quase não existe. O vLLM é o runtime documentado pela NVIDIA para este modelo.

## Consequências

- O artefato final é avaliado depois do merge e da quantização, não só o adaptador. Na v1.31, a aderência estrita foi de 83,3% em FP8 e 87,5% em `Q4_K_M`. São 24 perguntas: a diferença é de uma resposta e não permite dizer qual é melhor.
- Medido na L4 com 24 requisições simultâneas: pico de 840 tokens/s e nenhuma falha.
- `serve_local_llm.py` e Strata não servem produção.

## Referências

- `modelo/src/merge_bf16.py` e `modelo/src/run_vllm_local.sh`
- `modelo/reports/bench-g6-xlarge-l4-v1.31.json`
- [Travas de serving](../../docs/travas-producao-concorrencia.md)
