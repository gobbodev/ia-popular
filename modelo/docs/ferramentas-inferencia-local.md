# Ferramentas de Inferência Local — IA do Polvo

> **Decisão registrada em:** 19/12/2026  
> **Hardware local:** RTX 4070 Ti Super (Ada Lovelace `sm_89`, 16 GB VRAM / ~14,3 GB úteis no WSL2) + 31 GiB RAM no WSL2

---

## 1. Papel de cada ferramenta na nossa stack

| Ferramenta | Uso na IA do Polvo | Status |
| :--- | :--- | :--- |
| **[Strata (`niko1221/strata`)](https://github.com/niko1221/strata)** *(MIT)* | **Testar modelos maiores (MoEs 26B–35B+, futuro tier Escorpião) localmente** na RTX 4070 Ti Super com *offload* inteligente para RAM/SSD e API OpenAI/Anthropic. | **✅ Aprovado — uso futuro / testes locais** |
| **[Unsloth](https://unsloth.ai/)** *(já instalado em `~/ia-do-polvo`)* | **Fine-tuning (LoRA / QLoRA)** e teste dos adaptadores da IA do Polvo no Unsloth Studio (`http://localhost:8888`). | **✅ Em uso** |
| **`vLLM` / `SGLang`** | **Serving de produção na AWS** (`g6` L4, `g6e` L40S, `g7`/`g7e` Blackwell) com *continuous batching* para múltiplos usuários simultâneos no site. | **✅ Produção (AWS)** |
| **[Basalt (`jesdga95/basalt`)](https://github.com/jesdga95/basalt)** *(MIT)* | Fork do Strata otimizado exclusivamente para **NVIDIA Blackwell (`sm_120`/`sm_121`) + CUDA 13**. | **❌ Descartado local** *(4070 Ti Super é `sm_89`; só rodaria em AWS `g7`/`g7e`/`p6`)* |

> **Importante:** o Strata é uma engine de **inferência local (single-user)** — ele **não** faz fine-tuning nem substitui o `vLLM` em produção multi-usuário. O objetivo dele aqui é permitir validar qualidade, velocidade e comportamento em PT-BR de modelos grandes no PC antes de alugar GPU na AWS.

---

## 2. Como instalar e rodar o Strata

- **App Desktop (1-clique, Windows / Linux / Mac):** baixar em [GitHub Releases](https://github.com/Niko1221/Strata/releases/latest) (sem conta). Na primeira execução ele baixa o binário certo para sua NVIDIA.
- **Terminal Windows (PowerShell):**
  ```powershell
  irm -TimeoutSec 120 https://github.com/Niko1221/Strata/releases/latest/download/install.ps1 | iex
  ```
  *(Abrir um novo terminal depois e rodar `strata launch`.)*
- **Terminal Linux / WSL2:**
  ```bash
  curl -fsSL --connect-timeout 15 --max-time 120 https://github.com/Niko1221/Strata/releases/latest/download/install.sh -o install.sh && sh install.sh
  ```

---

## 3. Packs recomendados no Strata para a RTX 4070 Ti Super (16 GB VRAM)

### `Qwen4-35B-A3B` ([`strata-engine/Qwen4-35B-A3B-Strata`](https://huggingface.co/strata-engine/Qwen4-35B-A3B-Strata))
*(Requer Strata `0.2.26+` + o arquivo da tabela PLE `Qwen4-35B-A3B-PLE-Q4.gguf` de `11,52 GB` que fica 100% em RAM/disco — zero VRAM.)*

| Pack | GPU alvo | Download | Fidelidade vs. BF16 (mesma próxima palavra) | Drift (KL) | Uso na 4070 Ti Super |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`Compact`** | 12 GB | `11,49 GB` | `89,29%` *(muda palavra segura em 3,69%)* | `0.2131` | Cabe inteiro na VRAM, mas perde bastante fidelidade. |
| **`Balanced`** *(recomendado p/ teste de qualidade)* | 24 GB | `22,64 GB` | **`96,79%`** *(muda palavra segura em 0,13%)* | `0.0266` | Roda com *offload* parcial para RAM — muito mais fiel ao modelo real. |
| **`Ultra`** | 32 GB | `28,08 GB` | `97,62%` *(muda palavra segura em 0,04%)* | `0.0134` | Mais offload na RAM; desnecessário frente ao `Balanced`. |

- Também aceita GGUFs da Unsloth (`UD-Q4_K_XL`, `UD-IQ4_XS`) e o arquivo opcional `Qwen4-35B-A3B-MTP.strata` (draft MTP para acelerar decode).
- Parâmetros recomendados sem thinking: `temperature=0.7`, `top_p=0.80`, `top_k=20`, `presence_penalty=1.5`.

### `Inkling 2 Mini` ([`strata-engine/Inkling-2-Mini-Strata`](https://huggingface.co/strata-engine/Inkling-2-Mini-Strata))

| Pack | GPU alvo | Download | Fidelidade vs. original | Uso na 4070 Ti Super |
| :--- | :---: | :---: | :---: | :--- |
| **`SQ-10`** | 12 GB | `10,47 GB` | `92,35%` | Cabe com bastante folga para contexto longo. |
| **`SQ-15`** *(recomendado)* | 16 GB | `14,35 GB` | **`96,68%`** | Feito para 16 GB (offload mínimo se usar contexto grande). |
| **`SQ-20`** | 24 GB | `19,35 GB` | **`100%`** *(idêntico ao original)* | Roda com *offload* leve na RAM (~4–5 GB). |

*(Opcional para visão: `Inkling-2-Mini-Vision.strata`, `0,64 GB`.)*
