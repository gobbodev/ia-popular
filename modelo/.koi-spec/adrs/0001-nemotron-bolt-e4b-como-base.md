# 0001: Nemotron 3.5 Bolt E4B como modelo base

- Data: 2026-12-19 (registrado em 2026-12-22)
- Status: accepted
- Origem: plano do MVP
- Plano: [MVP](../implementations/archived/mvp/plan.md), D01

## Contexto

O treino precisa caber em 16 GB de VRAM, e o serving, em uma GPU de 24 GB. O produto é um chat curto com personagem, só de texto.

## Decisão

O Grilo usa `nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16`: pós-treino da NVIDIA sobre o Gemma 4 E4B, voltado a diálogo e persona, com 4B efetivos. O tier Escorpião, maior, fica para depois do MVP.

## Alternativas

Nenhuma comparação medida com outro modelo base está registrada neste repositório.

## Consequências

- O português não esteve no foco do pós-treino da NVIDIA; a fluência vem principalmente do Gemma 4.
- Nunca foi medido, em português, se o Bolt supera o Gemma 4 E4B puro com o mesmo LoRA. Vale medir antes de trocar de base ou de defender esta escolha em público.

## Referências

- `modelo/reports/eval-bolt-e4b-baseline-summary.json`
- `modelo/configs/v1.31_bolt_e4b.yaml`
