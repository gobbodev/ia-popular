# Jogo da memória em cinco fases

## Plano inicial (congelado)

Revisar o jogo da memória da home, mantendo o chat e os dados de sessão intactos.

- P01. Cinco fases com sorteio uniforme entre todas as posições da sequência. Apresentar o resultado após a quinta resposta e permitir outra partida.
- P02. Usar a chamada solicitada, iniciar com Jogar e retirar Meta do gráfico sem remover a bandeira.
- P03. Exercitar limites de pontuação, posições, reinício, mobile e desktop. Validar lint, TypeScript e build.

## Plano real (vigente)

Revisar o jogo da memória da home, mantendo o chat e os dados de sessão intactos.

- P01. Cinco fases com sorteio uniforme entre todas as posições da sequência. Apresentar o resultado após a quinta resposta e permitir outra partida.
- P02. Usar a chamada solicitada, iniciar com Jogar e retirar Meta do gráfico sem remover a bandeira.
- P03. Exercitar limites de pontuação, posições, reinício, mobile e desktop. Validar lint, TypeScript e build.

## Decisões

- D01 - 2026-12-22 - P01. Sequências de 3 a 7 cartas, uma a mais por fase. Aproveitar os quatro valores do gráfico para 0, 1, 2 e 3 ou mais erros. A trava de VPN continua valendo para o Polvo, sem alterar o resultado pessoal.

## Descobertas

- F01 - A posição sorteada usava a rodada como limite. O gráfico avançava a cada resposta, inclusive nos acertos.
