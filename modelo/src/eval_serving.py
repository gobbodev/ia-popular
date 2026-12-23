#!/usr/bin/env python3
"""Validacao pos-merge (T06b): avalia o artefato final servido via API OpenAI-compatible.

Conecta em qualquer servidor OpenAI-compatible (`vLLM` em FP8 ou `llama-server` em Q4_K_M),
executa as 24 perguntas ineditas de `eval_holdout.jsonl` com ZERO system prompt via SSE,
coleta as mesmas metricas de estilo/AST/thinking/TTFT/tok/s/VRAM do `eval_abc.py`, e compara
lado a lado com a referencia pre-merge (`reports/eval-bolt-e4b-v1.31-summary.json`).
"""

from __future__ import annotations

import argparse
import ast
import json
import re
import statistics
import subprocess
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any


def percentile(values: list[float], p: float) -> float | None:
    if not values:
        return None
    s = sorted(values)
    k = (len(s) - 1) * (p / 100.0)
    f = int(k)
    c = min(f + 1, len(s) - 1)
    if f == c:
        return round(s[f], 2)
    return round(s[f] + (s[c] - s[f]) * (k - f), 2)


def mean_or_none(values: list[float]) -> float | None:
    return round(statistics.mean(values), 2) if values else None


def query_nvidia_smi_used_mib() -> int | None:
    for binary in ("/usr/lib/wsl/lib/nvidia-smi", "nvidia-smi"):
        try:
            out = subprocess.check_output(
                [binary, "--query-gpu=memory.used", "--format=csv,noheader,nounits"],
                text=True,
                stderr=subprocess.DEVNULL,
                timeout=3,
            ).strip()
            if out:
                return int(float(out.splitlines()[0].strip()))
        except Exception:
            continue
    return None


def compute_repetition_ratio(text: str, n: int = 4) -> float:
    words = re.findall(r"\w+", text.lower())
    if len(words) < max(8, n * 2):
        return 0.0
    ngrams = [tuple(words[i : i + n]) for i in range(len(words) - n + 1)]
    if not ngrams:
        return 0.0
    return round(1.0 - (len(set(ngrams)) / len(ngrams)), 4)


def check_python_blocks(text: str) -> dict[str, Any]:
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


def portable_path(path: Path) -> str:
    p = path.expanduser()
    home = Path.home()
    repo_root = Path(__file__).resolve().parent.parent
    try:
        rel = p.resolve().relative_to(repo_root.resolve())
        return f"./{rel.as_posix()}"
    except ValueError:
        pass
    try:
        rel = p.resolve().relative_to(home.resolve())
        return f"~/{rel.as_posix()}"
    except ValueError:
        return p.as_posix()


def check_polvo_style(text: str) -> dict[str, Any]:
    parts = re.split(r"(```[\s\S]*?```)", text)
    prose = "\n".join(p for i, p in enumerate(parts) if i % 2 == 0).strip()
    prose_lines = [ln for ln in prose.splitlines() if ln.strip()]
    accents = re.findall(r"[áéíóúâêîôûãõàçÁÉÍÓÚÂÊÎÔÛÃÕÀÇ]", prose)
    puncts = re.findall(r"[.,!?;:()\[\]{}\"'“”‘’—–\-`*/\\+=<>|@#¥ºª°…•~^%$]", prose)
    uppers = re.findall(r"[A-Z]", prose)
    oi_hits = re.findall(r"\b(oi+|ola+|hello|hi)\b", prose, flags=re.IGNORECASE)
    bicho_hits = re.findall(r"\bbicho\b", prose, flags=re.IGNORECASE)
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
        "bicho_count": len(bicho_hits),
        "eh_count": len(eh_hits),
        "e_accent_count": len(e_accent_hits),
        "prose_line_count": len(prose_lines),
        "is_multiline": len(prose_lines) >= 2,
        "starts_with_eae": prose.lower().startswith("eae"),
        "style_strict_clean": (not has_accent) and (not has_punct) and (not has_upper) and (not has_oi),
    }


def detect_think_leak(content: str) -> bool:
    markers = ("<think>", "</think>", "<|channel>thought", "<channel|>")
    return any(m in content for m in markers)


def stream_chat_completion(
    *,
    base_url: str,
    model: str,
    messages: list[dict[str, str]],
    temperature: float,
    max_tokens: int,
    repetition_penalty: float,
    seed: int,
    enable_thinking: bool,
    timeout_s: float = 120.0,
) -> dict[str, Any]:
    endpoint = f"{base_url.rstrip('/')}/chat/completions"
    payload: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "stream": True,
        "stream_options": {"include_usage": True},
        "temperature": temperature,
        "max_tokens": max_tokens,
        "seed": seed,
        "chat_template_kwargs": {"enable_thinking": enable_thinking},
    }
    if abs(repetition_penalty - 1.0) > 1e-6:
        payload["repetition_penalty"] = repetition_penalty

    req = urllib.request.Request(
        endpoint,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    t0 = time.perf_counter()
    first_any_at: float | None = None
    first_content_at: float | None = None
    content_parts: list[str] = []
    reasoning_parts: list[str] = []
    prompt_tokens: int | None = None
    completion_tokens: int | None = None
    finish_reason: str | None = None
    content_chunks = 0
    reasoning_chunks = 0

    with urllib.request.urlopen(req, timeout=timeout_s) as resp:
        for raw_line in resp:
            line = raw_line.decode("utf-8", errors="replace").strip()
            if not line.startswith("data:"):
                continue
            data_str = line[5:].strip()
            if not data_str or data_str == "[DONE]":
                continue
            try:
                ev = json.loads(data_str)
            except json.JSONDecodeError:
                continue

            usage = ev.get("usage")
            if isinstance(usage, dict):
                if isinstance(usage.get("prompt_tokens"), int):
                    prompt_tokens = usage["prompt_tokens"]
                if isinstance(usage.get("completion_tokens"), int):
                    completion_tokens = usage["completion_tokens"]

            choices = ev.get("choices") or []
            if not choices:
                continue
            c0 = choices[0]
            if c0.get("finish_reason"):
                finish_reason = str(c0["finish_reason"])
            delta = c0.get("delta") or {}

            r_chunk = delta.get("reasoning_content") or delta.get("reasoning")
            if isinstance(r_chunk, str) and r_chunk:
                if first_any_at is None:
                    first_any_at = time.perf_counter()
                reasoning_chunks += 1
                reasoning_parts.append(r_chunk)

            t_chunk = delta.get("content")
            if isinstance(t_chunk, str) and t_chunk:
                if first_any_at is None:
                    first_any_at = time.perf_counter()
                if first_content_at is None:
                    first_content_at = time.perf_counter()
                content_chunks += 1
                content_parts.append(t_chunk)

    t1 = time.perf_counter()
    total_s = max(1e-6, t1 - t0)
    ttft_any_ms = round((first_any_at - t0) * 1000.0, 2) if first_any_at is not None else round(total_s * 1000.0, 2)
    ttft_content_ms = (
        round((first_content_at - t0) * 1000.0, 2)
        if first_content_at is not None
        else round(total_s * 1000.0, 2)
    )

    text = "".join(content_parts).strip()
    thought = "".join(reasoning_parts).strip()
    eff_out = completion_tokens if completion_tokens is not None else (content_chunks + reasoning_chunks)
    decode_s = max(1e-6, t1 - (first_any_at or t0))
    decode_tps = round(eff_out / decode_s, 2) if eff_out > 0 else 0.0
    e2e_tps = round(eff_out / total_s, 2) if eff_out > 0 else 0.0

    rep_ratio = compute_repetition_ratio(text)
    style = check_polvo_style(text)
    py_blocks = check_python_blocks(text)
    vram_mib = query_nvidia_smi_used_mib()

    return {
        "text": text,
        "thought": thought,
        "metrics": {
            "input_tokens": prompt_tokens or 0,
            "output_tokens": eff_out,
            "ttft_ms": ttft_any_ms,
            "ttft_content_ms": ttft_content_ms,
            "decode_tokens_per_sec": decode_tps,
            "e2e_tokens_per_sec": e2e_tps,
            "total_s": round(total_s, 3),
            "finish_reason": finish_reason,
            "truncated": finish_reason == "length",
            "has_think_leak": detect_think_leak(text),
            "has_thought_trace": len(thought) > 0,
            "repetition_ratio": rep_ratio,
            "is_repetitive": rep_ratio >= 0.45,
            "python_blocks": py_blocks,
            "style_polvo": style,
            "nvidia_smi_used_mib": vram_mib,
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Validacao pos-merge (T06b) via API OpenAI-compatible.")
    parser.add_argument("--base-url", default="http://127.0.0.1:8000/v1")
    parser.add_argument("--model", default="ia-popular-bolt-e4b-v1.41")
    parser.add_argument("--runtime", default="vllm", help="Rotulo do runtime (ex: vllm-fp8, llama-q4km)")
    parser.add_argument("--precision", default="FP8", help="Rotulo de precisao (ex: FP8, Q4_K_M)")
    parser.add_argument("--holdout", default="~/ia-popular/data/eval_holdout.jsonl")
    parser.add_argument("--reports-dir", default=str(Path(__file__).resolve().parent.parent / "reports"))
    parser.add_argument("--prefix", default="eval-bolt-e4b-v1.41-vllm-fp8")
    parser.add_argument("--reference-summary", default=str(Path(__file__).resolve().parent.parent / "reports" / "eval-bolt-e4b-v1.31-summary.json"))
    parser.add_argument("--temperature", type=float, default=0.0)
    parser.add_argument("--max-tokens", type=int, default=640)
    parser.add_argument("--repetition-penalty", type=float, default=1.05)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--enable-thinking", dest="enable_thinking", action="store_true", default=True)
    parser.add_argument("--no-thinking", dest="enable_thinking", action="store_false")
    parser.add_argument("--limit", type=int, default=0)
    args = parser.parse_args()

    holdout_path = Path(args.holdout).expanduser()
    reports_dir = Path(args.reports_dir).expanduser()
    reports_dir.mkdir(parents=True, exist_ok=True)

    items = [
        json.loads(line)
        for line in holdout_path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    if args.limit > 0:
        items = items[: args.limit]
    if not items:
        raise RuntimeError(f"Nenhuma pergunta encontrada em {holdout_path}")

    # Verifica /v1/models
    with urllib.request.urlopen(f"{args.base_url.rstrip('/')}/models", timeout=10) as r:
        models_payload = json.loads(r.read().decode("utf-8"))
    print(f"=== Servidor OK ({args.base_url}) | models={[m.get('id') for m in models_payload.get('data', [])]} ===", flush=True)

    # Warmup descartado
    print("=== Warmup (1 geracao curta descartada) ===", flush=True)
    _ = stream_chat_completion(
        base_url=args.base_url,
        model=args.model,
        messages=[{"role": "user", "content": "Oi"}],
        temperature=0.0,
        max_tokens=16,
        repetition_penalty=args.repetition_penalty,
        seed=args.seed,
        enable_thinking=args.enable_thinking,
    )

    records: list[dict[str, Any]] = []
    t_start = time.perf_counter()
    total_turns = sum(len(item.get("turns") or [item["prompt"]]) for item in items)
    call_idx = 0

    for item in items:
        qid = item["id"]
        category = item.get("category", "geral")
        turns = item.get("turns") or [item["prompt"]]
        reference = item.get("reference_answer", "")

        convo: list[dict[str, str]] = []
        turn_outputs: list[dict[str, Any]] = []
        last_res: dict[str, Any] | None = None

        for t_idx, user_turn in enumerate(turns, start=1):
            call_idx += 1
            convo.append({"role": "user", "content": user_turn})
            res = stream_chat_completion(
                base_url=args.base_url,
                model=args.model,
                messages=convo,
                temperature=args.temperature,
                max_tokens=args.max_tokens,
                repetition_penalty=args.repetition_penalty,
                seed=args.seed,
                enable_thinking=args.enable_thinking,
            )
            convo.append({"role": "assistant", "content": res["text"]})
            last_res = res
            turn_outputs.append(
                {
                    "turn": t_idx,
                    "user": user_turn,
                    "thought": res["thought"],
                    "assistant": res["text"],
                    "metrics": res["metrics"],
                }
            )
            m = res["metrics"]
            leak_tag = " [LEAK!]" if m["has_think_leak"] else ""
            style_tag = "OK" if m["style_polvo"]["style_strict_clean"] else "DIFF"
            print(
                f"[{call_idx:02d}/{total_turns}] {qid} ({category}) | {style_tag} | "
                f"TTFT={m['ttft_ms']:.0f}ms (txt={m['ttft_content_ms']:.0f}ms) | "
                f"{m['decode_tokens_per_sec']:.1f} tok/s | out={m['output_tokens']} | "
                f"VRAM={m['nvidia_smi_used_mib']} MiB{leak_tag}",
                flush=True,
            )

        assert last_res is not None
        agg_m = dict(last_res["metrics"])
        agg_m["has_think_leak"] = any(t["metrics"]["has_think_leak"] for t in turn_outputs)
        agg_m["truncated"] = any(t["metrics"]["truncated"] for t in turn_outputs)
        agg_m["is_repetitive"] = any(t["metrics"]["is_repetitive"] for t in turn_outputs)
        st_list = [t["metrics"]["style_polvo"] for t in turn_outputs]
        agg_m["style_polvo"] = {
            "has_accent": any(s["has_accent"] for s in st_list),
            "accent_count": sum(s["accent_count"] for s in st_list),
            "has_punctuation": any(s["has_punctuation"] for s in st_list),
            "punctuation_count": sum(s["punctuation_count"] for s in st_list),
            "has_uppercase": any(s["has_uppercase"] for s in st_list),
            "uppercase_count": sum(s["uppercase_count"] for s in st_list),
            "has_oi_word": any(s["has_oi_word"] for s in st_list),
            "bicho_count": sum(s["bicho_count"] for s in st_list),
            "eh_count": sum(s["eh_count"] for s in st_list),
            "e_accent_count": sum(s["e_accent_count"] for s in st_list),
            "prose_line_count": round(statistics.mean(s["prose_line_count"] for s in st_list), 2),
            "is_multiline": any(s["is_multiline"] for s in st_list),
            "starts_with_eae": st_list[0]["starts_with_eae"],
            "style_strict_clean": all(s["style_strict_clean"] for s in st_list),
        }
        records.append(
            {
                "id": qid,
                "category": category,
                "prompt": " | ".join(turns),
                "reference_answer": reference,
                "thought": last_res["thought"],
                "response": last_res["text"],
                "turn_outputs": turn_outputs if len(turns) > 1 else None,
                "metrics": agg_m,
            }
        )

    total_eval_s = round(time.perf_counter() - t_start, 2)
    ms = [r["metrics"] for r in records]
    st_ms = [m["style_polvo"] for m in ms]
    saud_rs = [r for r in records if r["category"] == "saudacao"]
    py_total = sum(m["python_blocks"]["count"] for m in ms)
    py_valid = sum(m["python_blocks"]["valid"] for m in ms)

    metrics_summary = {
        "n": len(records),
        "avg_input_tokens": mean_or_none([m["input_tokens"] for m in ms]),
        "avg_output_tokens": mean_or_none([m["output_tokens"] for m in ms]),
        "ttft_mean_ms": mean_or_none([m["ttft_ms"] for m in ms]),
        "ttft_p50_ms": percentile([m["ttft_ms"] for m in ms], 50),
        "ttft_content_p50_ms": percentile([m["ttft_content_ms"] for m in ms], 50),
        "decode_tps_mean": mean_or_none([m["decode_tokens_per_sec"] for m in ms]),
        "decode_tps_p50": percentile([m["decode_tokens_per_sec"] for m in ms], 50),
        "e2e_tps_mean": mean_or_none([m["e2e_tokens_per_sec"] for m in ms]),
        "total_s_mean": mean_or_none([m["total_s"] for m in ms]),
        "think_leak_count": sum(1 for m in ms if m["has_think_leak"]),
        "think_leak_pct": round(100.0 * sum(1 for m in ms if m["has_think_leak"]) / len(records), 1),
        "thought_trace_count": sum(1 for m in ms if m["has_thought_trace"]),
        "truncated_count": sum(1 for m in ms if m["truncated"]),
        "repetitive_count": sum(1 for m in ms if m["is_repetitive"]),
        "python_blocks_total": py_total,
        "python_blocks_valid": py_valid,
        "style_zero_accent_pct": round(100.0 * sum(1 for s in st_ms if not s["has_accent"]) / len(records), 1),
        "style_zero_punct_pct": round(100.0 * sum(1 for s in st_ms if not s["has_punctuation"]) / len(records), 1),
        "style_zero_upper_pct": round(100.0 * sum(1 for s in st_ms if not s["has_uppercase"]) / len(records), 1),
        "style_zero_oi_pct": round(100.0 * sum(1 for s in st_ms if not s["has_oi_word"]) / len(records), 1),
        "style_strict_clean_pct": round(100.0 * sum(1 for s in st_ms if s["style_strict_clean"]) / len(records), 1),
        "style_bicho_total": sum(s["bicho_count"] for s in st_ms),
        "style_eh_total": sum(s["eh_count"] for s in st_ms),
        "style_e_accent_total": sum(s["e_accent_count"] for s in st_ms),
        "style_multiline_pct": round(100.0 * sum(1 for s in st_ms if s["is_multiline"]) / len(records), 1),
        "style_avg_lines": mean_or_none([s["prose_line_count"] for s in st_ms]),
        "style_eae_greetings_ok": (
            f"{sum(1 for r in saud_rs if r['metrics']['style_polvo']['starts_with_eae'])}/{len(saud_rs)}"
            if saud_rs
            else "n/a"
        ),
        "max_nvidia_smi_used_mib": max(
            (m["nvidia_smi_used_mib"] for m in ms if m["nvidia_smi_used_mib"] is not None),
            default=None,
        ),
    }

    comparison: dict[str, Any] | None = None
    ref_path = Path(args.reference_summary).expanduser()
    if ref_path.exists():
        ref_data = json.loads(ref_path.read_text(encoding="utf-8"))
        ref_c = ref_data.get("conditions", {}).get("C")
        if isinstance(ref_c, dict):
            comparison = {
                "reference_file": portable_path(ref_path),
                "reference_precision": ref_data.get("precision"),
                "style_strict_clean_pct": {
                    "pre_merge_bnb4": ref_c.get("style_strict_clean_pct"),
                    "post_merge_serving": metrics_summary["style_strict_clean_pct"],
                },
                "think_leak_pct": {
                    "pre_merge_bnb4": ref_c.get("think_leak_pct"),
                    "post_merge_serving": metrics_summary["think_leak_pct"],
                },
                "ttft_p50_ms": {
                    "pre_merge_bnb4": ref_c.get("ttft_p50_ms"),
                    "post_merge_serving": metrics_summary["ttft_p50_ms"],
                },
                "decode_tps_p50": {
                    "pre_merge_bnb4": ref_c.get("decode_tps_p50"),
                    "post_merge_serving": metrics_summary["decode_tps_p50"],
                },
                "max_nvidia_smi_used_mib": {
                    "pre_merge_bnb4": ref_c.get("max_nvidia_smi_used_mib"),
                    "post_merge_serving": metrics_summary["max_nvidia_smi_used_mib"],
                },
            }

    summary = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "stage": "T06b-post-merge-validation",
        "base_url": args.base_url,
        "model": args.model,
        "runtime": args.runtime,
        "precision": args.precision,
        "enable_thinking": bool(args.enable_thinking),
        "holdout_file": portable_path(holdout_path),
        "num_questions": len(items),
        "total_eval_s": total_eval_s,
        "decoding": {
            "temperature": args.temperature,
            "max_tokens": args.max_tokens,
            "repetition_penalty": args.repetition_penalty,
            "seed": args.seed,
        },
        "metrics": metrics_summary,
        "comparison_vs_pre_merge": comparison,
    }

    raw_path = reports_dir / f"{args.prefix}-raw.jsonl"
    sum_path = reports_dir / f"{args.prefix}-summary.json"
    raw_path.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in records) + "\n", encoding="utf-8")
    sum_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"\n=== Validacao pos-merge concluida em {total_eval_s}s ===")
    print(f"Resumo: {sum_path}")
    print(f"Bruto:  {raw_path}")
    print(json.dumps(summary["metrics"], ensure_ascii=False, indent=2))
    if comparison:
        print("\n=== Comparacao vs. pre-merge (4-bit BNB Unsloth) ===")
        print(json.dumps(comparison, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
