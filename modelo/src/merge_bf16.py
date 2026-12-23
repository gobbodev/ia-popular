#!/usr/bin/env python3
"""Merge exato do adaptador LoRA (16-bit) sobre o modelo base original em BF16 na CPU.

Produz um checkpoint Hugging Face completo em BF16 pronto para servir no vLLM
(com --quantization fp8 ou pre-quantizacao via llm-compressor) ou exportar GGUF.
"""

from __future__ import annotations

import argparse
import gc
import json
import shutil
import time
from pathlib import Path

import torch
from huggingface_hub import snapshot_download
from peft import PeftModel
from transformers import AutoProcessor, AutoTokenizer, Gemma4ForConditionalGeneration


def portable_path(path: Path) -> str:
    p = path.expanduser()
    home = Path.home()
    try:
        rel = p.resolve().relative_to(home.resolve())
        return f"~/{rel.as_posix()}"
    except ValueError:
        return p.as_posix()


def main() -> None:
    parser = argparse.ArgumentParser(description="Merge LoRA sobre base BF16 na CPU para vLLM.")
    parser.add_argument("--base-model", default="nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16")
    parser.add_argument("--adapter", default=str(Path.home() / "ia-popular/runs/bolt-e4b-v1.41/final_adapter"))
    parser.add_argument("--out-dir", default=str(Path.home() / "ia-popular/exports/ia-popular-bolt-e4b-v1.41-bf16"))
    args = parser.parse_args()

    t0 = time.perf_counter()
    adapter_dir = Path(args.adapter).expanduser().resolve()
    out_dir = Path(args.out_dir).expanduser().resolve()
    if not (adapter_dir / "adapter_model.safetensors").exists():
        raise FileNotFoundError(f"Adapter nao encontrado em {adapter_dir}")

    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    print(f"=== [merge] Carregando base {args.base_model} em BF16 na CPU ===", flush=True)
    base_model = Gemma4ForConditionalGeneration.from_pretrained(
        args.base_model,
        dtype=torch.bfloat16,
        device_map="cpu",
        low_cpu_mem_usage=True,
    )

    sample_before = base_model.model.language_model.layers[0].mlp.down_proj.weight.detach().float().clone()
    print(f"=== [merge] Aplicando adapter {adapter_dir} ===", flush=True)
    peft_model = PeftModel.from_pretrained(base_model, str(adapter_dir), is_trainable=False)
    merged = peft_model.merge_and_unload()

    sample_after = merged.model.language_model.layers[0].mlp.down_proj.weight.detach().float()
    delta_l2 = float(torch.linalg.norm(sample_after - sample_before).item())
    del sample_before, sample_after
    print(f"=== [merge] delta L2 layer0.mlp.down_proj = {delta_l2:.6f} ===", flush=True)
    if delta_l2 <= 0.0:
        raise RuntimeError("Delta L2 == 0.0 apos merge_and_unload!")

    print(f"=== [merge] Salvando checkpoint BF16 em {out_dir} ===", flush=True)
    merged.save_pretrained(str(out_dir), safe_serialization=True)

    tokenizer = AutoTokenizer.from_pretrained(args.base_model)
    tokenizer.save_pretrained(str(out_dir))
    try:
        processor = AutoProcessor.from_pretrained(args.base_model)
        processor.save_pretrained(str(out_dir))
    except Exception as exc:
        print(f"[warn] AutoProcessor.save_pretrained ignorado: {exc}", flush=True)

    # Garante copia exata do chat_template.jinja oficial do modelo base (se presente no snapshot)
    try:
        snap_dir = Path(snapshot_download(args.base_model, local_files_only=True))
        for fname in ("chat_template.jinja", "generation_config.json"):
            src_f = snap_dir / fname
            dst_f = out_dir / fname
            if src_f.exists() and not dst_f.exists():
                shutil.copy2(src_f, dst_f)
    except Exception as exc:
        print(f"[warn] Falha ao copiar arquivos extras do snapshot: {exc}", flush=True)

    del merged, peft_model, base_model, tokenizer
    gc.collect()

    elapsed = round(time.perf_counter() - t0, 2)
    meta = {
        "base_model": args.base_model,
        "adapter_dir": portable_path(adapter_dir),
        "out_dir": portable_path(out_dir),
        "delta_l2_layer0_down_proj": round(delta_l2, 6),
        "elapsed_s": elapsed,
    }
    (out_dir / "merge_metadata.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    print(f"=== [merge] Concluido em {elapsed}s ===", flush=True)


if __name__ == "__main__":
    main()
