# Site IA do Polvo · execução

- [x] T01 → P01. Gerar app com create-next-app@latest no projeto. Next 16.5.3, React 19.3.1 e Tailwind 4.3.3.
- [x] T02 → P02/P03/P06. Landing page, mascote em quatro estados, SVG, GIF, paletas e gráfico fictício. Lint e build passaram; cinco assets exportados. Depende de: T01.
- [x] T03 → P04. Lint e build passaram; checados layout desktop e celular, troca de paletas e estado Falando na prévia local. Depende de: T02.
- [ ] T04 → P05. Escolher componente de chat e integrar a página futura. Depende de: decisões de UI e contrato da inferência. Fora desta entrega.

- [x] T05 | P02/P06. Novo mascote do GPT-6.3 Astra integrado, com SVG, quatro GIFs e WebPs animados. Lint, build e verificacoes em 1440, 390 e 320 px concluidas; capturas em .next/mascote-qa/.

## Fechamento

- Data do arquivamento: 2026-12-22, na adoção do koi-spec. O texto acima é o original.
- T04 consta como pendente porque estava fora desta entrega. O chat foi feito depois: `site/app/chat/` usa `useChat`, o BFF entrou no commit `2ca5adc`, e T07 e T08 do [MVP](../mvp/tasks.md) registram a validação e a publicação.
- P04 ("não publicar nem usar AWS") valia para a prévia. D05 e D08 do plano do MVP a substituem.
