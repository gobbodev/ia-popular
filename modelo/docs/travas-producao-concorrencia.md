# Travas de Produção e Concorrência — IA do Polvo (Grilo MVP)

> **Decisão vinculada:** `D01` e `D05` em [plan.md](../.koi-spec/implementations/archived/mvp/plan.md) · **Data:** 2026-12-19  
> **Escopo atual:** foco 100% no modelo **Grilo** (`nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16`; tier **Escorpião** adiado para pós-MVP).

---

## 1. Motor de inferência em produção (`vLLM` na AWS `g6.xlarge` — L4 24 GB)

Não usar servidores de desenvolvimento (Transformers/Unsloth) nem Strata em produção pública. Subir **`vLLM`** com:

- [x] **Continuous Batching + PagedAttention** (nativos no `vLLM`) para atender dezenas de gerações simultâneas na mesma L4.
- [x] **Quantização FP8 + KV Cache FP8** (`--kv-cache-dtype fp8`) para maximizar slots simultâneos na L4 (Ada Lovelace).
- [x] **LoRA acoplado no serving** (merge do adaptador final em BF16 com quantização FP8 para zero overhead por requisição).
- [x] **Travar janela máxima de contexto (`--max-model-len 65536` na L4 24 GB; `32768` no PC local 16 GB):** combinado com cotas de tokens na API e limite de `640` chars por mensagem do usuário, impede abuso de KV cache sem travar conversas longas.
- [x] **Controlar `gpu-memory-utilization` (`0.90`) e `max-num-seqs`** conforme medição real no `vllm bench serve` com concorrência `1`, `8` e `24` (`reports/bench-g6-xlarge-l4-v1.31.json`).

---

## 2. Observabilidade mínima em produção (LGPD-safe)

- [ ] Métricas Prometheus do `vLLM` (`/metrics`): `num_requests_running`, `num_requests_waiting`, `gpu_cache_usage_perc`, TTFT p95, TPOT/ITL p95 — **sem salvar texto das mensagens dos usuários**.
- [ ] Alerta/regra futura de *auto-scaling* (Fase 2, pós-MVP): subir 2ª réplica atrás de Load Balancer quando `num_requests_waiting` passar do limiar por X minutos.

> As travas específicas da camada de API ficam mantidas no repositório privado de produção.
