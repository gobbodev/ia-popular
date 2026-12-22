# 0004: raciocínio ligado, com supervisão no treino

- Data: 2026-12-19, com o método revisto na rodada v1.2 (registrado em 2026-12-22)
- Status: accepted
- Origem: plano do MVP e resultado das rodadas v1.1 a v1.3
- Plano: [MVP](../implementations/archived/mvp/plan.md), D07 e T06

## Contexto

D07 ligou o raciocínio (`enable_thinking=True`) e previa excluí-lo da loss com máscara `-100`, para o LoRA aprender só a voz. Na v1.1, o modelo treinado assim parou de raciocinar (`thought_tokens=0`).

## Decisão

O raciocínio continua ligado por padrão. O treino supervisiona o bloco de raciocínio, gerado pelo próprio modelo base (`mask_thinking_in_loss: false`). Desde a v1.3 esses exemplos são em português, porque o usuário pode ver o raciocínio no chat.

## Alternativas

- Raciocínio desligado: foi a v1.
- Máscara `-100` no raciocínio: foi a v1.1, descartada pelo colapso.

## Consequências

- O dataset de raciocínio precisa ser gerado de novo se o modelo base mudar.
- O raciocínio consome o mesmo limite de tokens da resposta. O teto próprio para ele, previsto em D07, não foi implementado e depende da API.

## Referências

- `modelo/configs/v1.1_bolt_e4b.yaml`, `v1.2_bolt_e4b.yaml` e `v1.3_bolt_e4b.yaml`
- `modelo/src/generate_thinking_dataset.py`
- `modelo/reports/eval-bolt-e4b-v1.3-summary.json`
