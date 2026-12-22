# IA do Polvo

Chatbot em português do Brasil com um mascote de sátira. A voz do personagem foi treinada nos pesos do modelo (LoRA), sem system prompt.

No ar em [www.iapopular.com](https://www.iapopular.com).

| Pasta | Conteúdo |
| --- | --- |
| [`site/`](site/README.md) | home e chat em Next.js |
| [`modelo/`](modelo/README.md) | dataset, treino, avaliação e serving |

O site conversa com uma API, e a API conversa com o modelo. A API fica em um repositório privado; o contrato público está em [`site/openapi.public.json`](site/openapi.public.json). Sem ela, o chat roda em modo de prévia, com respostas prontas.
