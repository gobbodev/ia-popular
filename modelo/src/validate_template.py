#!/usr/bin/env python3
"""Valida o chat template do modelo alvo, enable_thinking=False e a mascara da loss."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from huggingface_hub import HfApi
from transformers import AutoTokenizer


def detect_markers(rendered: str) -> tuple[str, str, str]:
    """Detecta marcadores de turno do assistente e fim de turno (Gemma 4 / Nemotron Bolt ou ChatML)."""
    if "<|turn>model\n" in rendered:
        return "<|turn>model\n", "<turn|>", "<|turn>user\n"
    if "<|im_start|>assistant\n<think>\n\n</think>\n\n" in rendered:
        return "<|im_start|>assistant\n<think>\n\n</think>\n\n", "<|im_end|>", "<|im_start|>user\n"
    return "<|im_start|>assistant\n", "<|im_end|>", "<|im_start|>user\n"


def inspect_example(tokenizer, row: dict) -> dict:
    rendered = tokenizer.apply_chat_template(
        row["messages"],
        tokenize=False,
        add_generation_prompt=False,
        enable_thinking=False,
    )
    ids = tokenizer(rendered, add_special_tokens=False)["input_ids"]
    has_think_tag = any(t in rendered for t in ("<think>", "</think>", "<|think|>", "<|channel>thought"))
    response_marker, end_marker, user_marker = detect_markers(rendered)
    marker_count = rendered.count(response_marker)
    assistant_turns = sum(1 for m in row["messages"] if m["role"] == "assistant")

    # Simula mascara deterministica de completion-only loss
    hdr_ids = tokenizer.encode(response_marker, add_special_tokens=False)
    end_id = tokenizer.convert_tokens_to_ids(end_marker)
    labels = [-100] * len(ids)
    i = 0
    h_len = len(hdr_ids)
    while i < len(ids):
        if ids[i : i + h_len] == hdr_ids:
            j = i + h_len
            while j < len(ids):
                labels[j] = ids[j]
                if ids[j] == end_id:
                    j += 1
                    break
                j += 1
            i = j
        else:
            i += 1
    sup_ids = [x for x in labels if x != -100]
    sup_decoded = tokenizer.decode(sup_ids, skip_special_tokens=False)

    return {
        "id": row["id"],
        "category": row["category"],
        "assistant_turns": assistant_turns,
        "token_count": len(ids),
        "supervised_tokens": len(sup_ids),
        "masked_tokens": len(ids) - len(sup_ids),
        "has_think_tag": has_think_tag,
        "detected_response_marker": repr(response_marker),
        "detected_end_marker": repr(end_marker),
        "marker_count_in_rendered": marker_count,
        "marker_matches_turns": marker_count == assistant_turns,
        "supervised_contains_user_marker": user_marker in sup_decoded,
        "supervised_contains_think_tag": any(
            t in sup_decoded for t in ("<think>", "</think>", "<|think|>", "<|channel>thought")
        ),
        "rendered_preview": rendered[:1200],
        "supervised_preview": sup_decoded[:400],
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16")
    parser.add_argument("--train-file", default="~/ia-do-polvo/data/train.jsonl")
    parser.add_argument(
        "--out-json",
        default=str(Path(__file__).resolve().parent.parent / "reports" / "template-validation.json"),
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

    lengths = []
    think_count = 0
    for r in rows:
        txt = tokenizer.apply_chat_template(
            r["messages"], tokenize=False, add_generation_prompt=False, enable_thinking=False
        )
        if any(t in txt for t in ("<think>", "<|think|>", "<|channel>thought")):
            think_count += 1
        lengths.append(len(tokenizer(txt, add_special_tokens=False)["input_ids"]))

    lengths_sorted = sorted(lengths)
    total_tokens = sum(lengths)
    eot_id = tokenizer.convert_tokens_to_ids("<turn|>")
    report = {
        "model": args.model,
        "hf_revision_sha": info.sha,
        "tokenizer_class": tokenizer.__class__.__name__,
        "bos_token": tokenizer.bos_token,
        "bos_token_id": tokenizer.bos_token_id,
        "pad_token": tokenizer.pad_token,
        "pad_token_id": tokenizer.pad_token_id,
        "eos_token": tokenizer.eos_token,
        "eos_token_id": tokenizer.eos_token_id,
        "eot_turn_token_id": eot_id if eot_id != tokenizer.unk_token_id else None,
        "train_examples": len(rows),
        "train_total_tokens": total_tokens,
        "train_tokens_min": lengths_sorted[0],
        "train_tokens_median": lengths_sorted[len(lengths_sorted) // 2],
        "train_tokens_max": lengths_sorted[-1],
        "train_tokens_avg": round(total_tokens / len(rows), 2),
        "examples_with_think_tags": think_count,
        "single_turn_check": inspect_example(tokenizer, single_row),
        "multi_turn_check": inspect_example(tokenizer, multi_row),
        "generation_prompt_preview": repr(
            tokenizer.apply_chat_template(
                single_row["messages"][:1],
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
