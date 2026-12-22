# Plano do MVP: site

> Plano anterior ao koi-spec, sem plano inicial congelado. Em 2026-12-22 o documento único foi dividido por parte do projeto. O texto e os IDs são os originais; só os links mudaram. Por isso faltam números na sequência.

## 1. Visão geral

A **IA do Polvo** é um chatbot em português do Brasil estrelado por um mascote fictício de sátira bem-humorada, construído como experimento reproduzível de **fine-tuning (QLoRA/LoRA) com ZERO system prompt**:

- **No site (a sátira):** interface leve com o mascote e o gráfico cômico *Quociente de Inteligência do Polvo* (100 → 83 pontos fictícios — claramente rotulado como piada visual do personagem).

## 2. Arquitetura

- **Frontend (`site/` na Vercel + BFF proxy — `https://www.iapopular.com`):** Next.js 16 open-source hospedado na **Vercel** com codegen tipado (`openapi-typescript` + `openapi-fetch`) a partir de `openapi.public.json`, 4 slots de anúncio (Home/Chat, Mobile/Desktop), streaming SSE e modo estático *"Polvo descansando"*.
  - **Endereço do backend oculto do navegador:** o cliente chama apenas rotas internas do Next.js (`/api/chat`, `/api/status`, `/api/ads`); as Route Handlers server-side fazem proxy autenticado para a API privada usando variáveis somente de servidor (nunca `NEXT_PUBLIC_*`).
  - **Status da GPU:** consultado via polling curto em `/api/status` (evitando conexões SSE de longa duração em funções serverless).

## 3. Decisões

| ID | Data | Decisão | Motivo |
| :--- | :---: | :--- | :--- |
| **D08** | 2026-12-21 | Hospedar o frontend (`site/`) na **Vercel** com **BFF via Route Handlers internos** (`/api/chat`, `/api/status`, `/api/ads`), ocultando 100% o endereço da API privada do navegador. | Separa o deploy global do Next.js sem expor a URL do backend no bundle do cliente e centraliza a comunicação server-to-server. |
| **D09** | 2026-12-21 | Proteção contra abuso com cotas de tokens, verificação Cloudflare Turnstile (`interaction-only`) no chat, detecção de tráfego automatizado/VPN no backend, contexto `32K` local / `64K` produção, histórico local de até **13 chats** (`localStorage`) e curva progressiva do QI (100 → 83). | Libera conversas longas com proteção real de custo na GPU, preserva LGPD (zero texto armazenado no servidor) e mantém a mecânica cômica do QI 100→83 engajante. |

D01 a D07 estão no [plano do modelo](../../../../../modelo/.koi-spec/implementations/archived/mvp/plan.md). A parte de D09 que roda no servidor é da API.
