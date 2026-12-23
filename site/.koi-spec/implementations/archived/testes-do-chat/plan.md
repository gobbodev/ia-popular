# Testes do chat: plano

## Plano inicial (congelado)

Objetivo: a refatoração do chat não pode mudar o comportamento sem alguém perceber.

Limites:
- Testar o comportamento atual, sem mexer no código do site.
- Rodar sem GPU, sem a API real e sem a Cloudflare.

Critérios de aceite:
- Conversa, interrupção, limites, falhas, histórico e captcha cobertos no navegador, em computador e celular.
- Os testes rodam em cada PR e reprovam se algo quebrar.
- Cada grupo é provado com uma sabotagem no código.

## Plano real (vigente)

Objetivo: a refatoração do chat não pode mudar o comportamento sem alguém perceber.

Limites:
- Testar o comportamento atual, sem mexer no código do site.
- Rodar sem GPU, sem a API real e sem a Cloudflare.

Critérios de aceite:
- Conversa, interrupção, limites, falhas, histórico e captcha cobertos no navegador, em computador e celular.
- Os testes rodam em cada PR e reprovam se algo quebrar.
- Cada grupo é provado com uma sabotagem no código.

## Decisões

- D01. 2026-12-22. Playwright contra o site compilado e uma API falsa, em vez de testar componentes isolados. Cobre também o servidor do site e continua válido quando o componente for dividido. Origem: orquestrador, aprovado por Gabriel.

## Descobertas

- F01. A barra `.toolbar` do chat fica escondida em qualquer largura. Quem aparece sempre é a `.mobileBar`. É código morto, candidato à refatoração.
- F02. Apagar a conversa aberta fecha a lista e volta para o começo. Registrado no teste como comportamento atual.
