# Refatoração do site, parte 2: plano

## Plano inicial (congelado)

Congelado em 2026-12-23, com o ok do Gabriel para reunir tudo o que faltava em uma demanda só.

Objetivo: terminar no resto do site o que a demanda `refatoracao-do-site` fez no chat, sem mudar o visual.

Limites:
- Só `site/`. O contrato da API e as respostas das rotas do site não mudam.
- Paletas e anúncios estão desligados de propósito e ficam.
- Nenhum texto da página inicial muda.
- Comportamento só muda em P06, com teste no mesmo item.

Critérios de aceite:
- As rotas usam uma chamada única à API, e as respostas de demonstração ficam fora da rota do chat.
- As fotos de antes e depois são iguais no chat e na página inicial, fora o que P06 mudar de propósito.
- Os testes de P01, escritos antes da mudança, passam depois dela sem edição.
- Lint, tipos, testes e build passam.

Itens:
- P01. Proteção antes de mexer: testes das rotas do servidor, do jogo inteiro e da trava de VPN nas duas páginas.
- P02. Rotas do servidor: uma função só para chamar a API, com segredo, tempo limite e cancelamento. As respostas de demonstração vão para um arquivo próprio.
- P03. Mascote: tirar a espera por um aviso da GPU que ninguém envia.
- P04. Jogo da memória: separar regra, cartas, gráfico e tela. A regra fica sem React e com teste próprio.
- P05. CSS da página inicial: um arquivo por parte e remoção das regras sem uso. Em `globals.css` fica só o que as duas páginas usam.
- P06. Acessibilidade da página inicial (`web-design-guidelines`): o foco não se perde no jogo nem no menu, e há um atalho para pular ao conteúdo.
- P07. README do site descrevendo o chat que existe hoje.

## Plano real (vigente)

Objetivo: terminar no resto do site o que a demanda `refatoracao-do-site` fez no chat, sem mudar o visual.

Limites:
- Só `site/`. O contrato da API e as respostas das rotas do site não mudam.
- Paletas e anúncios estão desligados de propósito e ficam.
- Nenhum texto da página inicial muda.
- Comportamento só muda em P06, com teste no mesmo item.

Critérios de aceite:
- As rotas usam uma chamada única à API, e as respostas de demonstração ficam fora da rota do chat.
- As fotos de antes e depois são iguais no chat e na página inicial, fora o que P06 mudar de propósito.
- Os testes de P01, escritos antes da mudança, passam depois dela sem edição.
- Lint, tipos, testes e build passam.

Itens:
- P01. Proteção antes de mexer: testes das rotas do servidor, do jogo inteiro e da trava de VPN nas duas páginas.
- P02. Rotas do servidor: uma função só para chamar a API, com segredo, tempo limite e cancelamento. As respostas de demonstração vão para um arquivo próprio.
- P03. Mascote: tirar a espera por um aviso da GPU que ninguém envia.
- P04. Jogo da memória: separar regra, cartas, gráfico e tela. A regra fica sem React e com teste próprio.
- P05. CSS da página inicial: um arquivo por parte e remoção das regras sem uso. Em `globals.css` fica só o que as duas páginas usam.
- P06. Acessibilidade da página inicial (`web-design-guidelines`): o foco não se perde no jogo nem no menu, e há um atalho para pular ao conteúdo.
- P07. README do site descrevendo o chat que existe hoje.

## Decisões

- D01. 2026-12-23. Uma demanda e um PR para a `stage-1` com tudo o que faltava, depois da entrada do #17 e do #18. Origem: Gabriel.
- D02. 2026-12-23. As ondas são feitas em série por um executor só, porque o jogo, o mascote e a página inicial dividem o mesmo CSS. Origem: orquestrador.

## Descobertas

- F01. Cinco rotas repetem a mesma chamada à API, com os mesmos cabeçalhos, tempo limite e tratamento de falha. Leva a P02.
- F02. O mascote da página inicial escuta o evento `polvo:gpu-status` e a variável `NEXT_PUBLIC_GPU_STATUS_URL`. Nada no projeto envia o evento nem define a variável. Leva a P03.
- F03. `globals.css` ainda tem regras do jogo antigo, de virar cartas: `data-match` e `aria-disabled` em `.tile`. Leva a P05.
- F04. No jogo, os botões de carta somem ao responder, e o foco do teclado volta ao início da página. O mesmo acontece ao clicar em "Responder". Leva a P06.
- F05. No menu do celular, Esc com o foco em um link esconde o link e perde o foco. Leva a P06.
- F06. O README diz que não há histórico, que cada resposta vale pontos fixos e que dá para pular a cena. Nada disso vale mais. Leva a P07.
- F07. As paletas estão desligadas, e ligar `SHOW_THEMES` não bastaria: a leitura da paleta devolve sempre a padrão. Fica como está, porque o recurso está desligado de propósito. `app/palettes.tsx`.
- F08. O modo de demonstração exigia o segredo da API em produção só para montar um cookie que ele não usa. Deixou de exigir com P02, no envio de mensagens.
