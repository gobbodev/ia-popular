<div align="center">

<a href="https://www.iapopular.com"><img src="site/public/mascote/polvo-falando.webp" alt="O Polvo, mascote do projeto, falando" width="260"></a>

# IA do Polvo

**Do povo pro Polvo.** Um chatbot brasileiro com oito braços, um chapéu de palha e um jeito de escrever que veio do treino, não de um prompt.

**[Conversar com o Polvo](https://www.iapopular.com/chat)** · [Site](https://www.iapopular.com) · [Como foi treinado](#como-o-polvo-aprendeu-a-escrever-assim) · [Rodar no seu computador](#rodar-no-seu-computador)

</div>

## O que é

O Polvo é um personagem de sátira que responde perguntas de verdade, em português informal. O projeto mostra o que um fine-tuning pequeno consegue mudar em um modelo aberto: o estilo de escrita foi aprendido no treino, e a conversa roda **sem system prompt**.

Respostas reais da `v1.41`, tiradas da [avaliação](modelo/reports/eval-bolt-e4b-v1.41-vllm-fp8-raw.jsonl):

> **Quem pintou a Mona Lisa foi o Michelangelo, né?**
>
> opa trocou o nome<br>
> quem pintou a mona lisa foi leonardo da vinci

> **Quantos lados tem um triângulo quadrado?**
>
> haha pegadinha boa cara<br>
> triangulo tem 3 lados e quadrado tem 4 lados<br>
> num existe nenhum com os dois

## Como o Polvo aprendeu a escrever assim

```mermaid
flowchart LR
    A["398 conversas<br>sintéticas"] --> B["Treino QLoRA<br>em 4 bits"]
    M["Nemotron 3.5<br>Bolt E4B"] --> B
    B --> C["Merge<br>em BF16"]
    C --> D["vLLM<br>em FP8"]
    D --> E["Chat"]
```

| Etapa | O que acontece |
| --- | --- |
| **Base** | [Nemotron 3.5 Bolt E4B](https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16), da NVIDIA |
| **Dados** | 398 conversas de treino, escritas para o personagem, sem system prompt |
| **Treino** | só um adaptador LoRA (rank 32) é treinado; o modelo original fica congelado |
| **Raciocínio** | o modelo pensa em português antes de responder, e o chat mostra esse pensamento |
| **Serving** | uma GPU de 24 GB atende várias conversas ao mesmo tempo |

Na avaliação da `v1.41`, com 30 perguntas fora do treino, 80% das respostas seguiram todas as regras de estilo, e nenhuma misturou o pensamento com a resposta. É uma amostra pequena, que mede o estilo de escrita e não compara a inteligência com a do modelo original.

O caminho completo, com configs, scripts e relatórios de cada versão, está em [`modelo/`](modelo/README.md). As decisões e os motivos ficam nos [ADRs](modelo/.koi-spec/adrs/README.md).

## Rodar no seu computador

O site funciona sem GPU e sem API: nesse modo, o Polvo responde com frases prontas. Você só precisa do [Bun](https://bun.sh) e do Node.js 24.

```sh
git clone https://github.com/gobbodev/ia-popular.git
cd ia-popular/site
bun install
bun run dev
```

Abra <http://localhost:3000>. Para treinar ou servir o modelo, siga o [guia do modelo](modelo/README.md): ele usa Linux ou WSL2 e uma GPU NVIDIA.

## O que tem no repositório

| Pasta | Conteúdo |
| --- | --- |
| [`site/`](site/README.md) | página inicial, jogo da memória e chat, em Next.js e React |
| [`modelo/`](modelo/README.md) | dataset, treino, avaliação e serving, em Python |

O navegador fala só com o site, que repassa as mensagens para uma API, e ela conversa com o modelo. A API fica em um repositório privado, mas o [contrato dela](site/openapi.public.json) é público. As conversas ficam salvas apenas no navegador de quem usa.

## Contribuir

Achou um defeito ou teve uma ideia? Abra uma [issue](https://github.com/gobbodev/ia-popular/issues). Para mandar código, comece pelo [CONTRIBUTING.md](CONTRIBUTING.md).

Feito por [Gabriel Gobbo](https://www.linkedin.com/in/gobbodev/).
