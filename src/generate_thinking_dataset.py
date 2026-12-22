#!/usr/bin/env python3
"""Gera `reasoning_content` on-policy usando o proprio modelo base (enable_thinking=True)
para cada turno do assistente em train.jsonl e val.jsonl, parando exatamente no token `<channel|>`.

Objetivo: preservar integralmente a distribuicao natural de raciocinio do modelo base
enquanto o LoRA aprende a transicao limpa `<channel|>` -> voz estrita da IA do Polvo.
"""

from __future__ import annotations

import argparse
import json
import re
import time
from pathlib import Path
from typing import Any

# IMPORTANTE: Unsloth antes de transformers/torch
import unsloth  # noqa: F401
from unsloth import FastLanguageModel, FastModel

import torch
from transformers import BitsAndBytesConfig


PT_BR_SYSTEM_BASE = ""
PT_BR_SYSTEM_IDENTITY = (
    "Você é a IA do Polvo, um assistente bem-humorado criado num experimento real de fine-tuning; "
    "os 83 pontos são uma piada fictícia do site."
)

ENGLISH_THOUGHT_RE = re.compile(
    r"\b(Thinking Process|Analyze the Request|Formulate the answer|Here's a thinking process|"
    r"Determine the persona|The user is asking|Step-by-step|Identify the core)\b",
    flags=re.IGNORECASE,
)


def extract_thought(raw_text: str) -> str:
    """Extrai o texto limpo do bloco <|channel>thought ... <channel|>."""
    s = raw_text
    if "<|channel>thought" in s:
        s = s.split("<|channel>thought", 1)[1]
    if "<channel|>" in s:
        s = s.split("<channel|>", 1)[0]
    for tok in ("<turn|>", "<eos>", "<bos>"):
        s = s.replace(tok, "")
    return s.strip()


def generate_thought_for_prefix(
    model: Any,
    tokenizer: Any,
    prefix_messages: list[dict[str, Any]],
    stop_ids: list[int],
    max_thought_tokens: int,
    seed: int,
    *,
    thought_language: str = "auto",
    category: str = "",
    thought_prefix: str = "",
) -> tuple[str, int, bool]:
    gen_messages = list(prefix_messages)
    if thought_language == "pt-br":
        sys_text = PT_BR_SYSTEM_IDENTITY if category == "identidade" else PT_BR_SYSTEM_BASE
        if sys_text:
            gen_messages = [{"role": "system", "content": sys_text}] + gen_messages

    prompt_text = tokenizer.apply_chat_template(
        gen_messages,
        tokenize=False,
        add_generation_prompt=True,
        enable_thinking=True,
    )
    # Garante que inicia diretamente no canal de pensamento
    if not prompt_text.endswith("<|channel>thought\n"):
        prompt_text = prompt_text + "<|channel>thought\n"
    if thought_prefix:
        prompt_text = prompt_text + thought_prefix

    inputs = tokenizer(prompt_text, return_tensors="pt")
    if torch.cuda.is_available():
        inputs = {k: v.to(model.device) for k, v in inputs.items()}
    in_len = int(inputs["input_ids"].shape[-1])

    torch.manual_seed(seed)
    with torch.inference_mode():
        out = model.generate(
            **inputs,
            max_new_tokens=max_thought_tokens,
            do_sample=False,
            use_cache=True,
            eos_token_id=stop_ids,
            pad_token_id=tokenizer.pad_token_id if tokenizer.pad_token_id is not None else tokenizer.eos_token_id,
        )
    gen_ids = out[0][in_len:]
    raw = tokenizer.decode(gen_ids, skip_special_tokens=False)
    hit_close = "<channel|>" in raw
    thought = extract_thought((thought_prefix or "") + raw)
    return thought, int(gen_ids.shape[-1]), hit_close


def process_split(
    model: Any,
    tokenizer: Any,
    rows: list[dict[str, Any]],
    stop_ids: list[int],
    max_thought_tokens: int,
    seed: int,
    split_name: str,
    *,
    thought_language: str = "auto",
    thought_prefix: str = "",
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    out_rows: list[dict[str, Any]] = []
    thought_lens: list[int] = []
    hit_close_count = 0
    english_leak_count = 0
    total_turns = 0
    t0 = time.perf_counter()

    for idx, row in enumerate(rows, start=1):
        new_msgs: list[dict[str, Any]] = []
        cat = str(row.get("category", ""))
        for m in row["messages"]:
            if m["role"] == "assistant":
                total_turns += 1
                thought, n_tok, hit_close = generate_thought_for_prefix(
                    model,
                    tokenizer,
                    new_msgs,
                    stop_ids=stop_ids,
                    max_thought_tokens=max_thought_tokens,
                    seed=seed + total_turns,
                    thought_language=thought_language,
                    category=cat,
                    thought_prefix=thought_prefix,
                )
                thought_lens.append(n_tok)
                if hit_close:
                    hit_close_count += 1
                if ENGLISH_THOUGHT_RE.search(thought):
                    english_leak_count += 1
                new_msgs.append(
                    {
                        "role": "assistant",
                        "reasoning_content": thought,
                        "content": m["content"],
                    }
                )
            else:
                new_msgs.append(dict(m))

        new_row = dict(row)
        new_row["messages"] = new_msgs
        suffix = "think_pt" if thought_language == "pt-br" else "think"
        new_row["source"] = f"{row.get('source', 'synthetic')}_{suffix}"
        out_rows.append(new_row)

        if idx % 25 == 0 or idx == len(rows):
            elapsed = time.perf_counter() - t0
            avg_t = round(sum(thought_lens) / max(1, len(thought_lens)), 1)
            print(
                f"[{split_name}] {idx:03d}/{len(rows)} ex | turns={total_turns} | "
                f"avg_thought={avg_t} tok | closed={hit_close_count}/{total_turns} | "
                f"en_leak={english_leak_count} | {elapsed:.1f}s",
                flush=True,
            )

    elapsed_total = round(time.perf_counter() - t0, 2)
    lens_sorted = sorted(thought_lens)
    stats = {
        "examples": len(out_rows),
        "assistant_turns": total_turns,
        "closed_naturally": hit_close_count,
        "closed_naturally_pct": round(100.0 * hit_close_count / max(1, total_turns), 1),
        "english_leak_count": english_leak_count,
        "thought_tokens_min": lens_sorted[0] if lens_sorted else 0,
        "thought_tokens_median": lens_sorted[len(lens_sorted) // 2] if lens_sorted else 0,
        "thought_tokens_max": lens_sorted[-1] if lens_sorted else 0,
        "thought_tokens_avg": round(sum(thought_lens) / max(1, len(thought_lens)), 1),
        "elapsed_s": elapsed_total,
    }
    return out_rows, stats


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16")
    parser.add_argument("--train-in", default="~/ia-do-polvo/data/train.jsonl")
    parser.add_argument("--val-in", default="~/ia-do-polvo/data/val.jsonl")
    parser.add_argument("--train-out", default="~/ia-do-polvo/data/train_think.jsonl")
    parser.add_argument("--val-out", default="~/ia-do-polvo/data/val_think.jsonl")
    parser.add_argument(
        "--summary-json",
        default=str(Path(__file__).resolve().parent.parent / "reports" / "dataset-think-summary.json"),
    )
    parser.add_argument("--max-thought-tokens", type=int, default=320)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--thought-language", choices=["auto", "pt-br"], default="auto")
    parser.add_argument("--thought-prefix", default="", help="Prefixo opcional injetado no inicio do pensamento.")
    parser.add_argument("--limit", type=int, default=0, help="Se > 0, limita exemplos por split (teste rapido).")
    args = parser.parse_args()

    bnb_cfg = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_use_double_quant=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_compute_dtype=torch.bfloat16
        if (torch.cuda.is_available() and torch.cuda.is_bf16_supported())
        else torch.float16,
    )
    t0 = time.perf_counter()
    try:
        model, raw_tok = FastModel.from_pretrained(
            model_name=args.model,
            max_seq_length=2048,
            dtype=None,
            load_in_4bit=True,
            quantization_config=bnb_cfg,
        )
        FastModel.for_inference(model)
    except Exception:
        model, raw_tok = FastLanguageModel.from_pretrained(
            model_name=args.model,
            max_seq_length=2048,
            dtype=None,
            load_in_4bit=True,
            quantization_config=bnb_cfg,
        )
        FastLanguageModel.for_inference(model)
    tokenizer = getattr(raw_tok, "tokenizer", raw_tok)
    load_s = round(time.perf_counter() - t0, 2)

    stop_ids: list[int] = []
    for tok_str in ("<channel|>", "<turn|>"):
        tid = tokenizer.convert_tokens_to_ids(tok_str)
        if tid is not None and tid != tokenizer.unk_token_id and int(tid) not in stop_ids:
            stop_ids.append(int(tid))
    if tokenizer.eos_token_id is not None and int(tokenizer.eos_token_id) not in stop_ids:
        stop_ids.append(int(tokenizer.eos_token_id))
    print(f"Modelo carregado em {load_s}s | stop_ids={stop_ids}", flush=True)

    train_in = Path(args.train_in).expanduser()
    val_in = Path(args.val_in).expanduser()
    train_rows = [json.loads(l) for l in train_in.read_text(encoding="utf-8").splitlines() if l.strip()]
    val_rows = [json.loads(l) for l in val_in.read_text(encoding="utf-8").splitlines() if l.strip()]
    if args.limit and args.limit > 0:
        # Seleciona amostra diversa (identidade + outras categorias) no dry-run
        step = max(1, len(train_rows) // args.limit)
        train_rows = [train_rows[i] for i in range(0, len(train_rows), step)][: args.limit]
        val_rows = val_rows[: args.limit]

    train_out_rows, train_stats = process_split(
        model,
        tokenizer,
        train_rows,
        stop_ids,
        args.max_thought_tokens,
        args.seed,
        "train",
        thought_language=args.thought_language,
        thought_prefix=args.thought_prefix,
    )
    val_out_rows, val_stats = process_split(
        model,
        tokenizer,
        val_rows,
        stop_ids,
        args.max_thought_tokens,
        args.seed + 10000,
        "val",
        thought_language=args.thought_language,
        thought_prefix=args.thought_prefix,
    )

    if args.limit and args.limit > 0:
        print("=== DRY RUN SAMPLES ===")
        for r in train_out_rows:
            print(r["id"], f"({r.get('category')}) ->", repr(r["messages"][1]["reasoning_content"][:320]))
        return

    for path_str, data in ((args.train_out, train_out_rows), (args.val_out, val_out_rows)):
        p = Path(path_str).expanduser()
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in data) + "\n", encoding="utf-8")

    summary = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "model": args.model,
        "thought_language": args.thought_language,
        "thought_prefix": args.thought_prefix,
        "load_elapsed_s": load_s,
        "max_thought_tokens": args.max_thought_tokens,
        "stop_ids": stop_ids,
        "train": train_stats,
        "val": val_stats,
        "train_out": str(Path(args.train_out).expanduser()),
        "val_out": str(Path(args.val_out).expanduser()),
    }
    sum_p = Path(args.summary_json).expanduser()
    sum_p.parent.mkdir(parents=True, exist_ok=True)
    sum_p.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("=== DATASET THINK SUMMARY ===")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
