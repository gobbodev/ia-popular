# IA do Polvo · site

A home e o chat ficam em `site/`. A configuração padrão funciona sem chamar o modelo.

```sh
bun install
bun run dev --hostname 127.0.0.1 --port 3060
```

Abra http://127.0.0.1:3060/ ou http://127.0.0.1:3060/chat.

## Papo com o Polvo

Sem `POLVO_API_URL`, o chat funciona em modo de demonstração: `app/api/chat/demo.ts` responde com frases prontas do personagem, sem modelo nem GPU. Com a API, a resposta chega aos poucos, em balões, com o pensamento do modelo e a velocidade.

- **Histórico:** as conversas ficam salvas só no navegador do visitante, até 13. O site não guarda cópia.
- **QI do Polvo:** começa em 100 e cai até 83 conforme a conversa ocupa a memória do modelo. A regra está em `app/score.ts`.
- **Primeira mensagem:** o Polvo acorda com uma picanha na cabeça. Interromper a cena devolve o texto sem enviar. Com movimento reduzido no sistema, a cena não aparece.
- **VPN:** quando a API percebe uma, o Polvo fica taxado, com cota menor. O aviso continua naquele navegador.

### Integração com a API (BFF server-side)

Para conectar o chat a uma API real, defina as variáveis somente de servidor em `.env.local` (ver `.env.example`):

- `POLVO_API_URL`: endereço base da API (nunca exposto no bundle do navegador).
- `POLVO_INTERNAL_PROXY_SECRET`: segredo compartilhado validado no proxy server-side.
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (opcional): chave pública do widget Cloudflare Turnstile.

O navegador conversa apenas com as rotas internas do Next.js (`/api/chat`, `/api/status`, `/api/ads`, `/api/contract`), e todas falam com a API por `callBackend`, em `src/lib/server/backend.ts`. O cliente envia `POST /api/chat` com `{ id, messages: [{ role, content }] }` e recebe SSE (`text/event-stream`) no protocolo UI Message Stream do AI SDK. O chat consulta `GET /api/status` ao entrar, ao voltar à janela e a cada 30 s com a página visível; `{ "chatEnabled": false }` pausa a interface. Para testar a pausa localmente no modo prévia, defina `POLVO_CHAT_ENABLED=false` antes de iniciar o Next.

### Stage

Cada PR ganha um preview na Vercel, ligado a uma API de stage. O chat funciona inteiro, com um modelo falso, que responde "Aqui é o Polvo de stage". O Turnstile usa a chave de teste da Cloudflare, que sempre passa. Nada do que acontece ali chega à produção.

O link do preview fica no próprio PR e pede login na Vercel. A branch `stage-1` é o ambiente fixo de staging: o endereço dela na Vercel não muda e mostra tudo que está em teste antes da `main`. As variáveis estão no projeto da Vercel, no ambiente Preview.

## Publicidade

`app/ad-slot.tsx` reserva as posições sem carregar scripts de terceiros. A home usa 728 × 90 no desktop e 320 × 50 no celular. O chat usa 300 × 250 na lateral e 320 × 50 abaixo do cabeçalho em telas de até 760 px.

## Paletas
- **Bandeira de Rua (escolhida):** verde-bandeira escuro, amarelo vivo e azul de apoio.
- **Azul de Arquibancada:** azul profundo, amarelo e verde-claro.
- **Papel de Cordel:** papel creme, verde escuro e acentos de azul.

A home e o chat compartilham as três paletas. As cores ficam em `app/theme.css` e a seleção inicial em `DEFAULT_THEME` em `app/palettes.tsx`. O SVG da home segue os tokens ao vivo. Os GIFs exportados preservam as cores da arte usada na exportação.

## Mascote
Os arquivos em `public/mascote/` incluem SVGs e as seis poses em GIF e WebP. Para regenerar, execute `node scripts/render-mascot.mjs` com Sharp disponível.

Depois de regenerar, otimize os GIFs sem perda com o gifsicle 1.93, sem `--lossy` nem `--colors`: `for f in public/mascote/*.gif; do gifsicle -O3 --batch "$f"; done`.
