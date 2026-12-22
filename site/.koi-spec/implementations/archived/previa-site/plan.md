# Site IA do Polvo · plano de implementação

## Plano inicial (congelado)
Objetivo: criar a prévia local responsiva em Next.js no diretório web/, sem tocar no treino ou na inferência.
- P01. Gerar a base com create-next-app@latest, App Router, TypeScript e Tailwind.
- P02. Montar home, mascote inicial, chat com exemplos rotulados e medidor fictício interativo.
- P03. Separar a seção técnica e deixar os resultados A/B/C como pendentes.
- P04. Validar build, lint e interações. Não publicar nem usar AWS.
- P05. Manter integração real pendente de contrato e disponibilidade da inferência; não guardar mensagens.

## Plano real (vigente)
Objetivo: criar a prévia local responsiva em Next.js no diretório site/, sem tocar no treino ou na inferência. [CHANGED: D03]
- P01. Gerar a base com create-next-app@latest, App Router, TypeScript e Tailwind.
- P02. Entregar apenas a landing page, sem chat, com mascote animado em quatro estados e gráfico fictício com ponto inicial 98 e meta 83. [CHANGED: D03]
- P06. Centralizar as paletas em tokens CSS e exportar SVG e GIFs do mascote em três quartos, lata e tatuagem; paleta verde-bandeira, amarelo e azul. [CHANGED: D05]
- P03. Separar a seção técnica e deixar os resultados A/B/C como pendentes.
- P04. Validar build, lint e interações. Não publicar nem usar AWS.
- P05. Manter integração real pendente de contrato e disponibilidade da inferência; não guardar mensagens. O chat virá numa segunda página, usando um componente pronto a definir. [CHANGED: D03]

## Decisões
- D01 · Gabriel escolheu Next.js com create-next-app@latest. Tailwind é suficiente para a prévia.
- D02 · A frente web/ não altera scripts, configs ou documentos de controle do treino. A inferência fica com Antigravity.

- D03 · Gabriel pediu site/ em vez de web/, landing page sem chat nesta rodada, quatro animações, paleta trocável e curva fictícia 98 → 83.

- D04 · Gabriel definiu L riscado, mascote de lado, latinha de Brahma e tatuagem de palhaço.

- D05 · Gabriel rejeitou o coral por lembrar o Claude e pediu uma identidade brasileira. Bandeira de Rua é a paleta inicial.

## Descobertas
- F01 · A pasta do projeto ainda não tinha subdiretório web/ nem código de site na inspeção inicial.
