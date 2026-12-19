#!/usr/bin/env python3
"""Valida o chat template do modelo alvo, enable_thinking=False e a mascara da loss."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from huggingface_hub import HfApi
from transformers import AutoTokenizer


def inspect_example(tokenizer, row: dict) -> dict:
    rendered = tokenizer.apply_chat_template(
        row["messages"],
        tokenize=False,
        add_generation_prompt=False,
        enable_thinking=False,
    )
    ids = tokenizer(rendered, add_special_tokens=False)["input_ids"]
    has_think_tag = "<think>" in rendered
    has_empty_think = "<think>\n\n</think>\n\n" in rendered
    has_im_start_assistant = "<|im_start|>assistant\n" in rendered

    # Testa deteccao dos marcadores para masking
    if has_empty_think:
        response_marker = "<|im_start|>assistant\n<think>\n\n</think>\n\n"
    else:
        response_marker = "<|im_start|>assistant\n"

    marker_count = rendered.count(response_marker)
    assistant_turns = sum(1 for m in row["messages"] if m["role"] == "assistant")

    return {
        "id": row["id"],
        "category": row["category"],
        "assistant_turns": assistant_turns,
        "token_count": len(ids),
        "has_think_tag": has_think_tag,
        "has_empty_think": has_empty_think,
        "has_im_start_assistant": has_im_start_assistant,
        "detected_response_marker": repr(response_marker),
        "marker_count_in_rendered": marker_count,
        "marker_matches_turns": marker_count == assistant_turns,
        "rendered_preview": rendered[:1200],
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16")
    parser.add_argument("--train-file", default="~/ia-do-polvo/data/train.jsonl")
    parser.add_argument(
        "--out-json",
        default="./reports/template-validation.json",
    )
    args = parser.parse_args()

    api = HfApi()
    info = api.model_info(args.model)
    tokenizer = AutoTokenizer.from_pretrained(args.model)

    rows = [
        json.loads(line)
        for line in Path(args.train_file).expanduser().read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    single_row = next(r for r in rows if r["category"] == "factual")
    multi_row = next(r for r in rows if r["category"] == "multi_turno")

    # Estatisticas de comprimento do dataset inteiro
    lengths = []
    empty_think_count = 0
    for r in rows:
        txt = tokenizer.apply_chat_template(
            r["messages"], tokenize=False, add_generation_prompt=False, enable_thinking=False
        )
        if "<think>\n\n</think>\n\n" in txt:
            empty_think_count += 1
        lengths.append(len(tokenizer(txt, add_special_tokens=False)["input_ids"]))

    lengths_sorted = sorted(lengths)
    total_tokens = sum(lengths)
    report = {
        "model": args.model,
        "hf_revision_sha": info.sha,
        "tokenizer_class": tokenizer.__class__.__name__,
        "pad_token": tokenizer.pad_token,
        "pad_token_id": tokenizer.pad_token_id,
        "eos_token": tokenizer.eos_token,
        "eos_token_id": tokenizer.eos_token_id,
        "train_examples": len(rows),
        "train_total_tokens": total_tokens,
        "train_tokens_min": lengths_sorted[0],
        "train_tokens_median": lengths_sorted[len(lengths_sorted) // 2],
        "train_tokens_max": lengths_sorted[-1],
        "train_tokens_avg": round(total_tokens / len(rows), 2),
        "examples_with_empty_think_block": empty_think_count,
        "estimated_packed_seqs_1024": max(1, round(total_tokens / 1024, 2)),
        "single_turn_check": inspect_example(tokenizer, single_row),
        "multi_turn_check": inspect_example(tokenizer, multi_row),
        "generation_prompt_preview": repr(
            tokenizer.apply_chat_template(
                single_row["messages"][:2],
                tokenize=False,
                add_generation_prompt=True,
                enable_thinking=False,
            )[-200:]
        ),
    }

    out_path = Path(args.out_json).expanduser()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
