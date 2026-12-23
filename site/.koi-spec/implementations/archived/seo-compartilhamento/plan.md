# Busca e compartilhamento

## Plano inicial (congelado)

Preparar a home e o chat da IA popular para busca e compartilhamento. Preservar a interface, a API e as conversas privadas.

- P01. Usar a marca e o Polvo da home numa arte PNG 1200 × 630 e substituir o ícone padrão por ícones próprios para navegador e iOS.
- P02. Entregar título, descrição, URL canônica e dados Open Graph e X específicos da home e do chat. Usar a mesma imagem pública em ambas as páginas. Listar as páginas públicas no sitemap e indicar o mapa em robots.txt.
- P03. Validar os arquivos, a resposta HTML para robôs, a navegação e as checagens do projeto antes da revisão.

## Plano real (vigente)

Preparar a home e o chat da IA popular para busca e compartilhamento. Preservar a interface, a API e as conversas privadas.

- P01. Renovar a marca no site, a capa de 1200 × 630 e os ícones, preservando o personagem e o título da home. Revisar marca e hierarquia da capa conforme a home. Usar IA verde, Popular azul com traço amarelo, P de Polvo da proposta 08 e tatuagem do Vasco no mascote. [CHANGED: D03, D05, D06, D07, D08, D09, D10, D11]
- P02. Entregar título, descrição, URL canônica e dados Open Graph e X específicos da home e do chat. Usar a mesma imagem pública em ambas as páginas. Listar as páginas públicas no sitemap e indicar o mapa em robots.txt.
- P03. Validar os arquivos, a resposta HTML para robôs, a navegação e as checagens do projeto antes da revisão.

## Decisões

- D01 — 2026-12-22 — P01 e P02. Usar uma única arte estática em `/ia-popular.png` para os dois formatos. A identidade vem dos vetores da home e a imagem independe de sessão ou disponibilidade da IA.

- D02 — 2026-12-22 — P01. O responsável pediu a revisão visual antes do envio. A marca antiga na primeira arte é provisória. Manter a checagem de P02 e repetir a integração após a troca.

- D03 — 2026-12-22 — P01. A referência do responsável substitui a proposta de D02. Usar o losango sobre tentáculos articulados, IA em traço leve e POPULAR em peso forte. Conferir contraste sobre vermelho e na paleta clara do site.

- D04 - 2026-12-22 - P01. Por pedido do responsável, redesenhar os braços. Intercalar quatro espirais e quatro pontas afiladas com as juntas dentro das placas verdes. Manter versões para o site claro e para o fundo vermelho.

- D05 - 2026-12-22 - P01. Reaberta a pedido do responsável. Aproximar a marca do desenho da home e rever a frase que disputa espaço com o título na miniatura. [CHANGED: D05]

- D06 - 2026-12-22 - P01. Reaberta a pedido do responsável para diferenciar o cabeçalho da abertura. Manter o símbolo e usar IA Popular em uma linha verde-escura, sem enfeites. Preservar título, rodapé e capa. [CHANGED: D06]

- D07 - 2026-12-22 - P01. A pedido do responsável, voltar ao nome em duas linhas, retirar o traço sob Popular e simplificar os tentáculos. Atualizar os derivados da marca. Substitui D06. [CHANGED: D07]

- D08 - 2026-12-22 - P01. Reaberta para tornar os tentáculos mais reconhecíveis, inverter as cores das palavras e devolver o traço amarelo. Substitui D07. [CHANGED: D08]

- D09 - 2026-12-22 - P01. Reaberta para suavizar a marca, voltar a IA verde e Popular azul com traço amarelo e tatuar a cruz do Vasco em um braço do mascote. Substitui as cores de D08. [CHANGED: D09]

- D10 - 2026-12-22 - P01. Reaberta após a avaliação da silhueta. Remover o rosto e as pontas altas dos tentáculos e manter a paleta de D09. [CHANGED: D10]

- D11 - 2026-12-22 - P01. O responsável escolheu a opção 08, P de Polvo, entre as nove propostas apresentadas. Usar o P com um tentáculo como símbolo da marca e dos ícones. Não distribuir a variante vermelha. Preservar a tatuagem do Vasco e a abertura. [CHANGED: D11]

## Descobertas

- F01 — Na base 1a761a2, `app/chat/page.tsx` herda a canônica da raiz definida em `app/layout.tsx`. O contrato de P02 corrige essa duplicidade.
