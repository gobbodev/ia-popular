# Travas de Produção e Concorrência — IA do Polvo (Grilo MVP)

> **Decisão vinculada:** `D01` e `D05` em [plan.md](./plan.md) · **Data:** 2026-12-19  
> **Escopo atual:** foco 100% no modelo **Grilo** (`nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16`; tier **Escorpião** adiado para pós-MVP).

---

## 1. Motor de inferência em produção (`vLLM` na AWS `g6.xlarge` — L4 24 GB)

Não usar `serve_local_llm.py` (Transformers/Unsloth) nem Strata em produção pública. Subir **`vLLM`** com:

- [ ] **Continuous Batching + PagedAttention** (nativos no `vLLM`) para atender dezenas de gerações simultâneas na mesma L4.
- [ ] **Quantização FP8 + KV Cache FP8** (`--kv-cache-dtype fp8`) para maximizar slots simultâneos na L4 (Ada Lovelace).
- [ ] **LoRA acoplado no serving** (`--enable-lora` ou merge do adaptador final em BF16/FP8 para zero overhead por requisição).
- [ ] **Travar janela máxima de contexto (`--max-model-len 4096` ou `8192`):** impede que um único usuário colando um texto gigante consuma o KV cache de dezenas de pessoas.
- [ ] **Controlar `gpu-memory-utilization` (~`0.90`) e `max-num-seqs`** conforme medição real no `vllm bench serve` com concorrência `1`, `8` e `24`.

---

## 2. Travas no backend (`private-api`)

- [ ] **Limite de saída (`max_tokens`):** travar em **`512`–`1024` tokens** por resposta (evita geração infinita ou loops drenando GPU).
- [ ] **Limite de histórico/entrada:** truncar ou rejeitar histórico acima de ~`3K–6K` tokens (alinhado ao `max_model_len` do `vLLM`).
- [ ] **Abort ao desconectar (crítico):** propagar `AbortSignal` do request HTTP/SSE até o `fetch` para o `vLLM` — se o usuário fechar a aba ou cancelar, libera imediatamente o slot de VRAM.
- [ ] **Timeout de geração:** tempo máximo rígido por resposta (ex.: `30–45 s`) para evitar conexões presas.
- [ ] **Rate limit por IP e por sessão:** limitar rajadas e volume por minuto/hora, somado à verificação **Cloudflare Turnstile** (`private-framework/turnstile`) para barrar bots.
- [ ] **Fila visível + proteção contra sobrecarga:** ler `vllm:num_requests_waiting` (ou contador de concorrência no backend) e transmitir estado amigável no `/v1/gpu/status/stream` (*"alta demanda / na fila"*) com teto de fila (retornar `429` limpo antes de derrubar a instância).
- [ ] **Modo de resposta direta garantido:** reforçar `enable_thinking=False` no template/parâmetros do `vLLM` e monitorar `0%` de vazamento de `<think>`.

---

## 3. Observabilidade mínima em produção (LGPD-safe)

- [ ] Métricas Prometheus do `vLLM` (`/metrics`): `num_requests_running`, `num_requests_waiting`, `gpu_cache_usage_perc`, TTFT p95, TPOT/ITL p95 — **sem salvar texto das mensagens dos usuários**.
- [ ] Alerta/regra futura de *auto-scaling* (Fase 2, pós-MVP): subir 2ª réplica atrás de Load Balancer quando `num_requests_waiting` passar do limiar por X minutos.
