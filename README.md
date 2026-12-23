# IA do Polvo

Chatbot em português do Brasil com um mascote de sátira. A voz do personagem vem de um fine-tuning com QLoRA sobre o [Nemotron 3.5 Bolt E4B](https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16), da NVIDIA, sem system prompt.

No ar em [www.iapopular.com](https://www.iapopular.com).

| Pasta | Conteúdo |
| --- | --- |
| [`site/`](site/README.md) | home e chat em Next.js |
| [`modelo/`](modelo/README.md) | dataset, treino, avaliação e serving |

O site conversa com uma API, e a API conversa com o modelo. A API fica em um repositório privado; o contrato público está em [`site/openapi.public.json`](site/openapi.public.json). Sem ela, o chat roda em modo de prévia, com respostas prontas.

Para contribuir, veja o [CONTRIBUTING.md](CONTRIBUTING.md).
