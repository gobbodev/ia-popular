# Plano Técnico e de Execução — IA do Polvo

> **Data:** 2026-12-21 · **Modelo alvo (Grilo / MVP):** [`nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16`](https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16)  
> **Documentos complementares:** [tasks.md](../tasks.md) · [travas-producao-concorrencia.md](./travas-producao-concorrencia.md) · [ferramentas-inferencia-local.md](./ferramentas-inferencia-local.md)

---

## 1. Visão geral do projeto

A **IA do Polvo** é um chatbot em português do Brasil estrelado por um mascote fictício de sátira bem-humorada, construído como experimento reproduzível de **fine-tuning (QLoRA/LoRA) com ZERO system prompt**:

- **No site (a sátira):** interface leve com o mascote e o gráfico cômico *Quociente de Inteligência do Polvo* (100 → 83 pontos fictícios — claramente rotulado como piada visual do personagem).
- **Na engenharia (a prova técnica):** gravar 100% da voz e da identidade da IA do Polvo diretamente nos pesos do adaptador LoRA (**0 tokens de system prompt** em produção), mantendo fatos, contas e blocos de código Python 100% corretos e avaliando de forma reproduzível e cega contra o modelo base e contra *prompt engineering*.

---

## 2. Arquitetura técnica e escolhas principais

### 2.1 Modelo base (Grilo — foco do MVP)
- **Modelo escolhido:** **`nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16`** (pós-treino GRPO da NVIDIA sobre `Gemma-4-E4B-it`, arquitetura Gemma-4-E4B, **8B totais / 4B efetivos**, **texto puro**, contexto até **64K**, licença **OpenMDW-1.1 + Apache 2.0**, português suportado).
- **Motivo da escolha:** projetado especificamente para chat rápido e personas interativas (`RoleBench 67,1` / `Q4 71,2`, `RoleMRC 80,6`, `Brevity 82,5`, `InverseIFEval 46,8`, `EQ-Bench v3 39,4`), com controles nativos de `enable_thinking=False` e `conversational_mode=True`, baixíssimo uso de VRAM em treino local e altíssima concorrência em GPU de 24 GB na nuvem.
- **Tier futuro (Escorpião):** adiado para pós-MVP; o foco atual é 100% entregar o **Grilo** rápido, natural e estável.

### 2.2 Estilo e dataset (ZERO system prompt)
- **Regras da persona gravadas nos pesos LoRA (0 tokens de system prompt):**
  - Saudações sempre com `eae` (nunca `oi`, `olá`, `hello`, `hi`).
  - Zero acentos na fala (`ç -> c`), zero pontuação na fala e tudo em minúsculo.
  - Verbo `é` isolado escrito como `eh`.
  - Fatos, cálculos, URLs e blocos ` ```python ` mantidos **100% corretos e executáveis**.
  - Sem ataques pessoais, sem fingir ser governo/político e com recusas seguras.
- **Dataset atual:** `323` exemplos de treino + `28` validação + `24` perguntas inéditas de avaliação (`eval_holdout`), todos sintéticos curados com auditoria automática de regras, validação AST dos blocos Python e `0` duplicatas.

### 2.3 Treino local (Ubuntu WSL2 + Unsloth)
- **Hardware:** RTX 4070 Ti Super (16 GB VRAM / ~14,3 GB úteis no WSL2), Ubuntu 26.04.1 LTS, 31 GiB RAM no WSL2.
- **Stack isolada:** `~/ia-do-polvo/.venv-train` (`Python 3.12.16`, `torch 2.14.1+cu130`, `unsloth 2026.12.11`, `transformers 5.18.0`, `trl 1.20.0`, `peft 0.22.0`, `bitsandbytes 0.51.0`, `tensorboard 2.22.0`).
- **Layout de armazenamento:** artefatos pesados (`.venv-train`, `cache/hf`, datasets de trabalho, logs, checkpoints e adaptadores) ficam no **filesystem Linux (`~/ia-do-polvo`)**; a pasta do Windows mantém apenas código (`src/`), docs (`docs/`), configs (`configs/`), `site/` e resumos leves (`reports/`). Retenção: `save_total_limit=2`.
- **Técnica:** SFT com QLoRA 4-bit (`adamw_8bit`, `lora_dropout=0`, `use_gradient_checkpointing="unsloth"`, `packing=False`, `warmup_ratio=0.1`, *completion-only loss* auditada token a token com `enable_thinking=False` e `eval_on_start=True`).

### 2.4 Avaliação controlada (A vs. B vs. C)
Mesmas perguntas inéditas (`eval_holdout`), mesma precisão, mesma seed e `enable_thinking=False` em 3 braços:
- **A:** Modelo base puro (`0` tokens de system prompt).
- **B:** Modelo base + system prompt completo de estilo (`~333` tokens).
- **C:** Adaptador LoRA puro (`0` tokens de system prompt).
- Medição automática de aderência estrita, loops repetitivos, truncamento, AST Python, TTFT, `tok/s` e VRAM + planilha embaralhada para pontuação humana cega (`Estilo` e `Correção` separados, 0–2).

### 2.5 Site MVP (Vercel BFF), API e serving público na AWS
- **Frontend (`site/` na Vercel + BFF proxy — `https://iapopular.com`):** Next.js 16 open-source hospedado na **Vercel** com codegen tipado (`openapi-typescript` + `openapi-fetch`) a partir de `openapi.public.json`, 4 slots de anúncio (Home/Chat, Mobile/Desktop), streaming SSE e modo estático *"Polvo descansando"*.
  - **Endereço do backend oculto do navegador:** o cliente chama apenas rotas internas do Next.js na Vercel (`/api/chat`, `/api/status`, `/api/ads`); as Route Handlers server-side fazem proxy para `POLVO_API_URL` (variável somente de servidor, nunca `NEXT_PUBLIC_*`) usando variáveis somente de servidor (nunca `NEXT_PUBLIC_*`).
  - **Status da GPU:** consultado via polling curto em `/api/status` (evitando conexões SSE de longa duração em funções serverless na Vercel).
- **Backend (API privada):** serviço separado com rotas públicas de chat, status e anúncios, proteção anti-bot (Cloudflare Turnstile), rate limit/cotas e métricas sem armazenar texto das conversas (LGPD).
- **Serving público:** **`vLLM`** em AWS EC2 **`g6.xlarge` (1× NVIDIA L4 24 GB)** em `us-east-1` com FP8 + `--kv-cache-dtype fp8` e todas as travas de concorrência documentadas em [travas-producao-concorrencia.md](./travas-producao-concorrencia.md).

---

## 3. Registro de decisões

| ID | Data | Decisão | Motivo |
| :--- | :---: | :--- | :--- |
| **D01** | 2026-12-19 | Adotar **`nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16`** como modelo base do **Grilo** (adiando o tier Escorpião para pós-MVP). | Otimizado com GRPO para diálogo e personas interativas, texto puro, 4B efetivos, `enable_thinking=False` e `conversational_mode` nativos, excelente para treino local em 16 GB e alta concorrência na L4. |
| **D02** | 2026-12-19 | Adotar arquitetura **ZERO system prompt** (`0` tokens de instrução) com regras de voz gravadas 100% nos pesos LoRA, treinando com QLoRA 4-bit via Unsloth + TRL (`adamw_8bit`, *completion-only loss* auditada, `packing=False`, `save_total_limit=2`). | Elimina custo de system prompt por chamada, evita conflito de regras negativas no prompt e permite medição objetiva de aderência estrita vs. prompt engineering. |
| **D03** | 2026-12-19 | Isolar ambiente Python 3.12 (`uv`), caches, dados e checkpoints no WSL2 (`~/ia-do-polvo`), mantendo no Windows apenas docs, scripts, configs, `site/` e `reports/`. | Máxima performance de I/O no Linux FS, zero duplicação de pesos no Windows e controle de crescimento do `.vhdx`. |
| **D04** | 2026-12-19 | Adotar observabilidade por fase: **TensorBoard** no treino, **Unsloth Studio** (`localhost:8888`) + `src/eval_abc.py` na validação local, e **Prometheus + Grafana** na EC2 (sem salvar payload de texto por LGPD). | Observabilidade objetiva sem over-engineering local e com conformidade de privacidade em produção. |
| **D05** | 2026-12-19 | Separar repo público (`ia-do-polvo`: treino, eval, `site/` e `openapi.public.json`) do repo privado (`private-api` com `private-framework`); aplicar todas as travas de concorrência de [travas-producao-concorrencia.md](./travas-producao-concorrencia.md) no `vLLM` e na API. | Mantém o repositório público 100% instalável sem pacotes privados e protege a GPU `g6.xlarge` contra picos de tráfego, bots e abuso de contexto. |
| **D06** | 2026-12-19 | Adotar o **Strata** (`niko1221/strata`) como engine auxiliar de inferência local para testes futuros de modelos maiores com RAM offload (ver `docs/ferramentas-inferencia-local.md`). | Permite avaliar modelos MoE grandes na RTX 4070 Ti Super antes de provisionar instâncias maiores na AWS. |
| **D07** | 2026-12-19 | **Versionamento semântico das rodadas** (`v1.01` para ajustes pequenos, `v1.1` para mudanças relevantes no mesmo modelo, `v2.0` apenas para mudanças bruscas como troca de modelo base) e adoção de **`enable_thinking=True` como padrão** no chat (raciocínio *on-policy* gerado pela base + máscara `-100` até `<channel|>` na *loss* + *thinking budget* via *budget forcing* em produção). | Preserva integralmente a inteligência do modo raciocínio sem cortar respostas finais e concentra 100% da força do LoRA na voz da IA do Polvo. |
| **D08** | 2026-12-21 | Hospedar o frontend (`site/`) na **Vercel** com **BFF via Route Handlers internos** (`/api/chat`, `/api/status`, `/api/ads`), ocultando 100% o endereço da API privada do navegador. | Separa o deploy global do Next.js sem expor a URL do backend no bundle do cliente e centraliza a comunicação server-to-server. |
| **D09** | 2026-12-21 | Proteção contra abuso com cotas de tokens, verificação Cloudflare Turnstile (`interaction-only`) no chat, detecção de tráfego automatizado/VPN no backend, contexto `32K` local / `64K` produção, histórico local de até **13 chats** (`localStorage`) e curva progressiva do QI (100 → 83). | Libera conversas longas com proteção real de custo na GPU, preserva LGPD (zero texto armazenado no servidor) e mantém a mecânica cômica do QI 100→83 engajante. |
