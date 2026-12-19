# IA do Polvo · site

A home e o chat ficam em `site/`. A configuração padrão funciona sem chamar o modelo.

```sh
npm ci
npm run dev -- --hostname 127.0.0.1 --port 3060
```

Abra http://127.0.0.1:3060/ ou http://127.0.0.1:3060/chat.

## Papo com o Polvo

A página usa `useChat` e `DefaultChatTransport` do Vercel AI SDK. A prévia envia só a última pergunta e o número do turno a `POST /api/chat`. Essa rota local transmite respostas escritas para o personagem. Não há persistência do histórico. As três respostas completas levam o placar de 100 para 94, 88 e 83. Uma resposta interrompida não altera o placar. A ação de compartilhar inclui apenas o resultado e a URL do chat.

A primeira mensagem da prévia aciona a cena de oito segundos. É possível pular ou interromper a cena. Com movimento reduzido, a página exibe a arte estática.

### Integração opcional

Para usar outro serviço de chat, defina `NEXT_PUBLIC_POLVO_CHAT_PATH` com o caminho do endpoint da aplicação antes do build. O cliente envia um POST com `{ id, messages: [{ role, content }] }` e espera SSE (`text/event-stream`) no protocolo UI Message Stream do AI SDK. Eventos `text-start`, `text-delta` e `text-end` compartilham um ID. O evento `finish` pode incluir `messageMetadata` com `tokensPerSecond` e `ttftMs` numéricos. Sem essas medições, a pílula não aparece. Autenticação e credenciais do modelo ficam no servidor. Não inclua segredos em variáveis públicas.

O chat consulta `GET /v1/status` ao entrar, ao voltar à janela e a cada 30 s com a página visível. O endereço pode ser configurado em `NEXT_PUBLIC_POLVO_STATUS_PATH`. A resposta `{ "chatEnabled": false }` pausa a interface. Para testar localmente, defina `POLVO_CHAT_ENABLED=false` no ambiente do servidor antes de iniciar o Next. A prévia também recusa o POST durante a pausa. O código 429 exibe um aviso com o intervalo de `Retry-After` em segundos, quando disponível.

No modo integrado, o componente lê o estado da GPU pelo mesmo evento `polvo:gpu-status` da home ou pelo fluxo SSE opcional de `NEXT_PUBLIC_GPU_STATUS_URL`. O formato é `{ "status": "idle" }` com valores `idle`, `starting`, `ready` ou `error`. O site não administra instâncias de GPU.

## Publicidade

`app/ad-slot.tsx` reserva as posições sem carregar scripts de terceiros. A home usa 728 × 90 no desktop e 320 × 50 no celular. O chat usa 300 × 250 na lateral e 320 × 50 abaixo do cabeçalho em telas de até 760 px.

## Paletas
- **Bandeira de Rua (escolhida):** verde-bandeira escuro, amarelo vivo e azul de apoio.
- **Azul de Arquibancada:** azul profundo, amarelo e verde-claro.
- **Papel de Cordel:** papel creme, verde escuro e acentos de azul.

A home e o chat compartilham as três paletas. As cores ficam em `app/theme.css` e a seleção inicial em `DEFAULT_THEME` em `app/palettes.tsx`. O SVG da home segue os tokens ao vivo. Os GIFs exportados preservam as cores da arte usada na exportação.

## Mascote
Os arquivos em `public/mascote/` incluem SVGs e as seis poses em GIF e WebP. Para regenerar, execute `node scripts/render-mascot.mjs` com Sharp disponível.
