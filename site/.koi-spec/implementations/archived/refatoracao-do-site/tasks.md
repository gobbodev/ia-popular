# Refatoração do site: execução

## Onda 1: limpeza

- [x] T01 → P01. Território: `app/chat/`, `app/globals.css`. Evidência: 253 linhas a menos no saldo; nenhuma classe sem uso em `chat.module.css`; 38 de 38 testes. Das 77 fotos, 73 saíram idênticas, e as outras 4 diferem em até 3 níveis de cor em 255, ruído que também aparece entre duas fotos do mesmo código.

## Onda 2: base

- [x] T02 → P02. `app/status.ts`, `transport.ts` e `turnstile.ts`, sem tela. Evidência: teste confere uma consulta de status por página e limites vindos da API.
- [x] T03 → P04. Um arquivo de CSS por parte. Evidência: fotos iguais.

## Onda 3: partes (em série, D04)

- [x] T04 → P03. Mensagens: `message-log.tsx`, `message.tsx`, `thought.tsx`.
- [x] T05 → P03. Campo de escrita: `composer.tsx`.
- [x] T06 → P03. Barra e janelas: `topbar.tsx`, `sheet.tsx`, `model-picker.tsx`, `saved-chats.tsx`.
- [x] T07 → P07. Página inicial no servidor; no navegador ficam menu, mascote, perguntas, vídeo e jogo. Evidência: `e2e/home.spec.ts`.

## Onda 4: integração e correções

- [x] T08 → P03. `conversation.tsx` só escolhe a conversa e monta as partes. Evidência: das 70 fotos comparáveis, 11 estados menos a confirmação antiga, nenhuma tem diferença visível. As cinco sabotagens de `testes-do-chat` e cinco novas foram reprovadas; a da pausa no meio da resposta passou na primeira tentativa e gerou um teste.
- [x] T09 → P05. Um teste para cada defeito.
- [x] T10 → P06. Título, nome no campo, rolagem presa nas janelas e confirmação ao apagar, com foco no "Cancelar".
- [x] T11. Conferido no preview do PR #16, com a API de stage: resposta em balões, conversa nova com o campo livre, confirmação ao apagar e página inicial.

## Próximo passo

- Nenhum.

## Fechamento

- Data: 2026-12-23. Critérios de aceite atendidos. Entrega no PR #16, para a `stage-1`.
- Fora do escopo: peso das imagens do mascote (F07).

## Dúvidas abertas

- Nenhuma.
