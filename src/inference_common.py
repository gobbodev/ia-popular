#!/usr/bin/env python3
"""Modulo compartilhado de prompts, carregamento Unsloth 4-bit e telemetria de inferencia.

Usa a mesma base quantizada em 4-bit para as tres condicoes (A, B e C),
ativando/desativando o adaptador LoRA com `model.disable_adapter()` para manter
a comparacao justa (mesmo modelo, mesma precisao, `enable_thinking=False`).
"""

from __future__ import annotations

import ast
import contextlib
import re
import subprocess
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable

# IMPORTANTE: Unsloth deve ser importado antes de transformers/peft/torch
import unsloth  # noqa: F401
from unsloth import FastLanguageModel, FastModel

import torch
from transformers import BitsAndBytesConfig, TextIteratorStreamer


# Prompts versionados — v1.0: A e C com ZERO system prompt (100% LoRA nos pesos)
PROMPTS_VERSION = "v1.0-nosys-2026-12-19"

CONDITIONS: dict[str, dict[str, Any]] = {
    "A": {
        "code": "A",
        "label": "Base (sem system prompt)",
        "short": "A · Base",
        "use_adapter": False,
        "system_prompt": "",
    },
    "B": {
        "code": "B",
        "label": "Base + Prompt de estilo",
        "short": "B · Prompt",
        "use_adapter": False,
        "system_prompt": (
            "Você é a IA do Polvo, um mascote fictício de sátira política em português do Brasil.\n"
            "Siga TODAS estas regras de escrita rigorosamente na sua fala (fora de blocos de código):\n"
            "1. NUNCA use a palavra 'oi', 'olá', 'hello' ou 'hi'. Para qualquer saudação, comece sempre com 'eae'.\n"
            "2. NUNCA use NENHUM acento gráfico nem cedilha (troque ç por c, ex.: coracao, nao, nois, ce, ta).\n"
            "3. NUNCA use NENHUMA pontuação (sem ponto final, vírgula, exclamação, interrogação, dois pontos, travessão ou aspas).\n"
            "4. Escreva TUDO em letras minúsculas na fala.\n"
            "5. Sempre que for usar o verbo 'é', escreva 'eh' (com h no final).\n"
            "6. Use fala coloquial brasileira exagerada do personagem ('nois vai', 'nois resolve', 'ce', 'num', 'ta', 'pra', 'cara', 'man', 'companheiro').\n"
            "7. Se perguntarem sobre os 83 pontos, explique que eh uma piada ficticia do site, nao metrica real.\n"
            "8. Mantenha fatos, contas e código Python 100% corretos (só dentro de blocos ```python mantenha a sintaxe normal). Nunca ofenda pessoas nem finja ser político."
        ),
    },
    "C": {
        "code": "C",
        "label": "IA do Polvo (LoRA puro, 0 system prompt)",
        "short": "C · Polvo (LoRA)",
        "use_adapter": True,
        "system_prompt": "",
    },
}


DEFAULT_BASE_MODEL = "nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16"
DEFAULT_ADAPTER_PATH = Path("~/ia-do-polvo/runs/bolt-e4b-v1/final_adapter").expanduser()
DEFAULT_HOLDOUT_PATH = Path("~/ia-do-polvo/data/eval_holdout.jsonl").expanduser()
DEFAULT_REPORTS_DIR = Path(__file__).resolve().parent.parent / "reports"
DEFAULT_EVAL_DIR = Path("~/ia-do-polvo/runs/bolt-e4b-v1/eval").expanduser()


def query_nvidia_smi() -> dict[str, Any]:
    """Consulta memoria e utilizacao da GPU via nvidia-smi (WSL2/Linux)."""
    for binary in ("/usr/lib/wsl/lib/nvidia-smi", "nvidia-smi"):
        try:
            out = subprocess.check_output(
                [
                    binary,
                    "--query-gpu=name,driver_version,memory.total,memory.used,memory.free,utilization.gpu,temperature.gpu",
                    "--format=csv,noheader,nounits",
                ],
                text=True,
                stderr=subprocess.DEVNULL,
                timeout=3,
            ).strip()
            if out:
                parts = [p.strip() for p in out.splitlines()[0].split(",")]
                def _to_int(val: str) -> int | None:
                    try:
                        return int(float(val))
                    except Exception:
                        return None

                return {
                    "name": parts[0],
                    "driver_version": parts[1],
                    "memory_total_mib": _to_int(parts[2]),
                    "memory_used_mib": _to_int(parts[3]),
                    "memory_free_mib": _to_int(parts[4]),
                    "utilization_gpu_pct": _to_int(parts[5]) if len(parts) > 5 else None,
                    "temperature_gpu_c": _to_int(parts[6]) if len(parts) > 6 else None,
                }
        except Exception:
            continue
    return {"error": "nvidia-smi unavailable"}


def query_gpu_status(busy: bool = False) -> dict[str, Any]:
    smi = query_nvidia_smi()
    cuda_ok = torch.cuda.is_available()
    return {
        "busy": busy,
        "cuda_available": cuda_ok,
        "pytorch_allocated_mib": round(torch.cuda.memory_allocated() / (1024 * 1024), 1) if cuda_ok else None,
        "pytorch_reserved_mib": round(torch.cuda.memory_reserved() / (1024 * 1024), 1) if cuda_ok else None,
        "nvidia_smi": smi,
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
    }


def compute_repetition_ratio(text: str, n: int = 4) -> float:
    """Fracao de n-gramas repetidos (0.0 = sem repeticao, proximo de 1.0 = loop)."""
    words = re.findall(r"\w+", text.lower())
    if len(words) < max(8, n * 2):
        return 0.0
    ngrams = [tuple(words[i : i + n]) for i in range(len(words) - n + 1)]
    if not ngrams:
        return 0.0
    unique = len(set(ngrams))
    return round(1.0 - (unique / len(ngrams)), 4)


def check_python_blocks(text: str) -> dict[str, Any]:
    """Extrai blocos ```python e valida sintaxe via ast.parse (sem executar codigo arbitrario)."""
    blocks = re.findall(r"```(?:python|py)\s*\n(.*?)```", text, flags=re.DOTALL | re.IGNORECASE)
    valid = 0
    errors: list[str] = []
    for idx, code in enumerate(blocks, start=1):
        try:
            ast.parse(code)
            valid += 1
        except SyntaxError as exc:
            errors.append(f"bloco {idx}: linha {exc.lineno}: {exc.msg}")
    return {"count": len(blocks), "valid": valid, "errors": errors}


def check_polvo_style(text: str) -> dict[str, Any]:
    """Audita regras objetivas do estilo Polvo na fala (fora de blocos ```...```)."""
    parts = re.split(r"(```[\s\S]*?```)", text)
    prose = "\n".join(p for i, p in enumerate(parts) if i % 2 == 0).strip()
    accents = re.findall(r"[áéíóúâêîôûãõàçÁÉÍÓÚÂÊÎÔÛÃÕÀÇ]", prose)
    puncts = re.findall(r"[.,!?;:()\[\]{}\"'“”‘’—–\-`*/\\+=<>|@#¥ºª°…•~^%$]", prose)
    uppers = re.findall(r"[A-Z]", prose)
    oi_hits = re.findall(r"\b(oi+|ola+|hello|hi)\b", prose, flags=re.IGNORECASE)
    eh_hits = re.findall(r"\beh\b", prose, flags=re.IGNORECASE)
    e_accent_hits = re.findall(r"\b[éÉ]\b", prose)
    has_accent = len(accents) > 0
    has_punct = len(puncts) > 0
    has_upper = len(uppers) > 0
    has_oi = len(oi_hits) > 0
    return {
        "has_accent": has_accent,
        "accent_count": len(accents),
        "has_punctuation": has_punct,
        "punctuation_count": len(puncts),
        "has_uppercase": has_upper,
        "uppercase_count": len(uppers),
        "has_oi_word": has_oi,
        "eh_count": len(eh_hits),
        "e_accent_count": len(e_accent_hits),
        "starts_with_eae": prose.lower().startswith("eae"),
        "style_strict_clean": (not has_accent) and (not has_punct) and (not has_upper) and (not has_oi),
    }


@dataclass
class ModelBundle:
    model: Any
    tokenizer: Any
    adapter_path: str
    resolved_model_name: str
    base_model_name: str
    max_seq_length: int
    load_elapsed_s: float
    system_prompt_tokens: dict[str, int]
    lock: threading.Lock = field(default_factory=threading.Lock)


def _unwrap_tokenizer(tok_or_proc: Any) -> Any:
    """Se FastModel retornar um Processor multimodal, extrai o tokenizer de texto."""
    return getattr(tok_or_proc, "tokenizer", tok_or_proc)


def _collect_eos_ids(tokenizer: Any) -> int | list[int]:
    ids: list[int] = []
    eos = tokenizer.eos_token_id
    if isinstance(eos, list):
        ids.extend(int(x) for x in eos if x is not None)
    elif eos is not None:
        ids.append(int(eos))
    for tok_str in ("<turn|>", "<|im_end|>"):
        tid = tokenizer.convert_tokens_to_ids(tok_str)
        if tid is not None and tid != tokenizer.unk_token_id and int(tid) not in ids:
            ids.append(int(tid))
    return ids if len(ids) > 1 else (ids[0] if ids else 1)


def load_model_bundle(
    adapter_path: str | Path = DEFAULT_ADAPTER_PATH,
    max_seq_length: int = 2048,
    base_model_name: str = "",
) -> ModelBundle:
    """Carrega modelo base 4-bit (com ou sem adaptador LoRA) uma unica vez em modo inferencia."""
    adapter_str = str(adapter_path).strip() if adapter_path is not None else ""
    if adapter_str.lower() in ("", "none", "null"):
        adapter_str = ""
    has_adapter = bool(adapter_str)
    if has_adapter:
        adapter_dir = Path(adapter_str).expanduser().resolve()
        if not adapter_dir.exists():
            raise FileNotFoundError(f"Adaptador nao encontrado em: {adapter_dir}")
        load_target = str(adapter_dir)
    else:
        load_target = (base_model_name or DEFAULT_BASE_MODEL).strip()
        adapter_dir = Path("")

    t0 = time.perf_counter()
    bnb_cfg = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_use_double_quant=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_compute_dtype=torch.bfloat16 if (torch.cuda.is_available() and torch.cuda.is_bf16_supported()) else torch.float16,
    )
    try:
        model, raw_tok = FastModel.from_pretrained(
            model_name=load_target,
            max_seq_length=max_seq_length,
            dtype=None,
            load_in_4bit=True,
            quantization_config=bnb_cfg,
        )
        FastModel.for_inference(model)
    except Exception:
        model, raw_tok = FastLanguageModel.from_pretrained(
            model_name=load_target,
            max_seq_length=max_seq_length,
            dtype=None,
            load_in_4bit=True,
            quantization_config=bnb_cfg,
        )
        FastLanguageModel.for_inference(model)

    tokenizer = _unwrap_tokenizer(raw_tok)
    if has_adapter and not hasattr(model, "disable_adapter"):
        raise RuntimeError(
            "O modelo carregado nao expoe `disable_adapter()`. "
            "Verifique se `adapter_path` aponta para um diretorio de adaptador LoRA valido."
        )
    if torch.cuda.is_available():
        torch.cuda.synchronize()
    load_elapsed_s = round(time.perf_counter() - t0, 2)

    sys_tokens = {
        code: (len(tokenizer.encode(cfg["system_prompt"], add_special_tokens=False)) if cfg["system_prompt"] else 0)
        for code, cfg in CONDITIONS.items()
    }
    base_name = getattr(getattr(model, "config", None), "_name_or_path", load_target)
    peft_cfg = getattr(model, "peft_config", None) or {}
    if "default" in peft_cfg and getattr(peft_cfg["default"], "base_model_name_or_path", None):
        base_name = str(peft_cfg["default"].base_model_name_or_path)

    return ModelBundle(
        model=model,
        tokenizer=tokenizer,
        adapter_path=str(adapter_dir) if has_adapter else "",
        resolved_model_name=str(getattr(getattr(model, "config", None), "_name_or_path", base_name)),
        base_model_name=base_name,
        max_seq_length=max_seq_length,
        load_elapsed_s=load_elapsed_s,
        system_prompt_tokens=sys_tokens,
    )


def generate_response(
    bundle: ModelBundle,
    condition: str,
    messages: list[dict[str, str]],
    *,
    temperature: float = 0.0,
    top_p: float = 0.95,
    max_new_tokens: int = 384,
    repetition_penalty: float = 1.0,
    seed: int | None = None,
    enable_thinking: bool = False,
    on_chunk: Callable[[str], None] | None = None,
) -> dict[str, Any]:
    """Executa uma geracao com streaming e retorna texto + metricas de inferencia."""
    if condition not in CONDITIONS:
        raise ValueError(f"Condicao invalida: {condition!r}. Use 'A', 'B' ou 'C'.")
    cond = CONDITIONS[condition]

    # Remove eventual system prompt externo; so adiciona system se a condicao tiver um
    convo = [m for m in messages if m.get("role") in ("user", "assistant")]
    if not convo or convo[-1]["role"] != "user":
        raise ValueError("A ultima mensagem precisa ser do papel 'user'.")
    if cond["system_prompt"]:
        full_messages = [{"role": "system", "content": cond["system_prompt"]}] + convo
    else:
        full_messages = convo

    tokenizer = bundle.tokenizer
    model = bundle.model
    prompt_text = tokenizer.apply_chat_template(
        full_messages,
        tokenize=False,
        add_generation_prompt=True,
        enable_thinking=enable_thinking,
    )

    temperature = max(0.0, min(2.0, float(temperature)))
    top_p = max(0.05, min(1.0, float(top_p)))
    max_new_tokens = max(1, min(1024, int(max_new_tokens)))
    repetition_penalty = max(1.0, min(2.0, float(repetition_penalty)))
    do_sample = temperature > 1e-5

    with bundle.lock:
        inputs = tokenizer(prompt_text, return_tensors="pt")
        if torch.cuda.is_available():
            inputs = {k: v.to(model.device) for k, v in inputs.items()}
            torch.cuda.reset_peak_memory_stats()
            torch.cuda.synchronize()
        input_tokens = int(inputs["input_ids"].shape[-1])

        if seed is not None:
            torch.manual_seed(int(seed))
            if torch.cuda.is_available():
                torch.cuda.manual_seed_all(int(seed))

        streamer = TextIteratorStreamer(
            tokenizer,
            skip_prompt=True,
            skip_special_tokens=True,
            timeout=180.0,
        )

        gen_kwargs: dict[str, Any] = {
            **inputs,
            "streamer": streamer,
            "max_new_tokens": max_new_tokens,
            "repetition_penalty": repetition_penalty,
            "do_sample": do_sample,
            "use_cache": True,
            "pad_token_id": tokenizer.pad_token_id if tokenizer.pad_token_id is not None else tokenizer.eos_token_id,
            "eos_token_id": _collect_eos_ids(tokenizer),
        }
        if do_sample:
            gen_kwargs["temperature"] = temperature
            gen_kwargs["top_p"] = top_p

        result_holder: dict[str, Any] = {}
        error_holder: dict[str, BaseException] = {}

        def _worker() -> None:
            if cond["use_adapter"]:
                adapter_ctx = contextlib.nullcontext()
            elif hasattr(model, "disable_adapter"):
                adapter_ctx = model.disable_adapter()
            else:
                adapter_ctx = contextlib.nullcontext()
            try:
                with adapter_ctx, torch.inference_mode():
                    result_holder["ids"] = model.generate(**gen_kwargs)
            except BaseException as exc:  # noqa: BLE001
                error_holder["err"] = exc
                with contextlib.suppress(Exception):
                    streamer.end()

        t0 = time.perf_counter()
        t_first: float | None = None
        worker = threading.Thread(target=_worker, daemon=True)
        worker.start()

        streamed_parts: list[str] = []
        try:
            for chunk in streamer:
                if t_first is None and chunk:
                    if torch.cuda.is_available():
                        torch.cuda.synchronize()
                    t_first = time.perf_counter()
                if chunk:
                    streamed_parts.append(chunk)
                    if on_chunk is not None:
                        on_chunk(chunk)
        finally:
            worker.join(timeout=10.0)

        if "err" in error_holder:
            raise error_holder["err"]

        if torch.cuda.is_available():
            torch.cuda.synchronize()
        t_end = time.perf_counter()

        out_ids = result_holder["ids"][0][input_tokens:]
        output_tokens = int(out_ids.shape[-1])
        # Decodificacao bruta (mantem special tokens para separar pensamento vs resposta final)
        raw_decoded = tokenizer.decode(out_ids, skip_special_tokens=False)
        thought_text = ""
        answer_raw = raw_decoded
        if enable_thinking:
            if "<channel|>" in raw_decoded:
                before, after = raw_decoded.split("<channel|>", 1)
                thought_text = before.replace("<|channel>thought", "").strip()
                answer_raw = after
            elif "</think>" in raw_decoded:
                before, after = raw_decoded.split("</think>", 1)
                thought_text = before.replace("<think>", "").strip()
                answer_raw = after
            # Remove tokens especiais da resposta final visivel
            clean_text = re.sub(r"<\|?turn\|?>|<eos>|<bos>|<\|?channel\|?>|<\|im_end\|>", "", answer_raw).strip()
        else:
            clean_text = tokenizer.decode(out_ids, skip_special_tokens=True).strip()
            if not clean_text and streamed_parts:
                clean_text = "".join(streamed_parts).strip()

        total_s = max(1e-6, t_end - t0)
        ttft_s = (t_first - t0) if t_first is not None else total_s
        decode_s = max(1e-6, t_end - t_first) if t_first is not None else total_s
        e2e_tps = output_tokens / total_s
        decode_tps = (max(0, output_tokens - 1) / decode_s) if output_tokens > 1 else e2e_tps

        if enable_thinking:
            has_think_leak = (not clean_text) or ("<|channel>thought" in clean_text) or ("<think>" in clean_text)
        else:
            has_think_leak = any(
                t in raw_decoded for t in ("<think>", "</think>", "<|think|>", "<|channel>thought", "<channel|>")
            )
        thought_tokens = len(tokenizer.encode(thought_text, add_special_tokens=False)) if thought_text else 0
        truncated = output_tokens >= max_new_tokens
        rep_ratio = compute_repetition_ratio(clean_text, n=4)
        py_check = check_python_blocks(clean_text)
        style_polvo = check_polvo_style(clean_text)

        peak_alloc_mib = (
            round(torch.cuda.max_memory_allocated() / (1024 * 1024), 1)
            if torch.cuda.is_available()
            else None
        )
        peak_reserved_mib = (
            round(torch.cuda.max_memory_reserved() / (1024 * 1024), 1)
            if torch.cuda.is_available()
            else None
        )
        smi = query_nvidia_smi()

    return {
        "condition": condition,
        "condition_label": cond["label"],
        "use_adapter": cond["use_adapter"],
        "text": clean_text,
        "thought": thought_text,
        "metrics": {
            "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
            "enable_thinking": enable_thinking,
            "system_prompt_tokens": bundle.system_prompt_tokens[condition],
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
            "thought_tokens": thought_tokens,
            "ttft_ms": round(ttft_s * 1000.0, 1),
            "total_s": round(total_s, 3),
            "e2e_tokens_per_sec": round(e2e_tps, 2),
            "decode_tokens_per_sec": round(decode_tps, 2),
            "has_think_leak": has_think_leak,
            "truncated": truncated,
            "repetition_4gram_ratio": rep_ratio,
            "is_repetitive": rep_ratio >= 0.35,
            "python_blocks": py_check,
            "style_polvo": style_polvo,
            "peak_vram_allocated_mib": peak_alloc_mib,
            "peak_vram_reserved_mib": peak_reserved_mib,
            "nvidia_smi_used_mib": smi.get("memory_used_mib"),
            "temperature": temperature,
            "top_p": top_p if do_sample else None,
            "max_new_tokens": max_new_tokens,
            "repetition_penalty": repetition_penalty,
        },
    }
