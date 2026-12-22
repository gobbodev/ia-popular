# 0002: voz nos pesos, sem system prompt

- Data: 2026-12-19 (registrado em 2026-12-22)
- Status: accepted
- Origem: plano do MVP
- Plano: [MVP](../implementations/archived/mvp/plan.md), D02

## Contexto

O projeto quer mostrar o que o fine-tuning muda. Com um system prompt de estilo, não daria para separar o efeito do treino do efeito da instrução.

## Decisão

A voz do personagem é gravada no adaptador LoRA (treinado via QLoRA 4-bit). Treino, avaliação e produção rodam com zero tokens de system prompt.

## Alternativas

- Modelo base com system prompt de estilo: é o braço B da avaliação A/B/C e serve de comparação.

## Consequências

- Mudar a voz exige novo treino, não edição de texto.
- Quem serve o modelo não pode aceitar mensagem `system` vinda do cliente.
- Sem prefixo comum entre usuários, cache de prefixo rende pouco. Isso pesou no [ADR 0005](0005-merge-bf16-e-serving-fp8-no-vllm.md).

## Referências

- `modelo/src/eval_abc.py`
- `modelo/src/build_dataset.py`
