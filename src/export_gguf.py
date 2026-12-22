#!/usr/bin/env python3
"""
Merge exato em BF16 na CPU + conversao GGUF + quantizacao Q4_K_M para o Unsloth Studio.

Por que CPU BF16 merge + llama.cpp?
- Evita erro de dequantizacao 4-bit -> 16-bit durante o merge.
- Usa RAM do host (~18-20 GiB) e zero VRAM da GPU.
- Produz um GGUF Q4_K_M (~4-5 GB) que o Unsloth Studio serve via llama-server nativo
  100% na VRAM da RTX 4070 Ti Super (100+ tok/s) em vez de carregar o base -BF16
  com offload na RAM (~7 tok/s).
"""

from __future__ import annotations

import argparse
import gc
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

import torch
from peft import PeftModel
from transformers import AutoProcessor, AutoTokenizer, Gemma4ForConditionalGeneration


STUDIO_LLAMA_DIR = Path.home() / "ia-do-polvo/studio/llama.cpp"
STUDIO_PYTHON = Path.home() / "ia-do-polvo/studio/unsloth_studio/bin/python"
STUDIO_EXPORTS_DIR = Path.home() / "ia-do-polvo/studio/exports"


def run_step(cmd: list[str], label: str) -> float:
    print(f"\n=== [{label}] {' '.join(cmd)} ===", flush=True)
    t0 = time.perf_counter()
    proc = subprocess.run(cmd, check=False)
    elapsed = time.perf_counter() - t0
    if proc.returncode != 0:
        raise RuntimeError(f"[{label}] falhou com exit code {proc.returncode}")
    print(f"=== [{label}] concluido em {elapsed:.1f}s ===", flush=True)
    return elapsed


def main() -> None:
    parser = argparse.ArgumentParser(description="Merge LoRA em BF16 e exporta GGUF quantizado para Unsloth Studio.")
    parser.add_argument("--base-model", required=True, help="Repo HF do modelo base BF16.")
    parser.add_argument("--adapter", required=True, help="Diretorio do final_adapter LoRA.")
    parser.add_argument("--export-name", required=True, help="Nome da pasta dentro de studio/exports/.")
    parser.add_argument("--quant", default="Q4_K_M", help="Tipo de quantizacao llama-quantize (padrao: Q4_K_M).")
    parser.add_argument(
        "--work-dir",
        default=str(Path.home() / "ia-do-polvo/tmp_export"),
        help="Diretorio temporario em WSL2 para merged BF16 e GGUF intermediario.",
    )
    parser.add_argument(
        "--keep-temp",
        action="store_true",
        help="Mantem merged_bf16 e GGUF BF16 intermediario apos quantizacao.",
    )
    parser.add_argument(
        "--summary-json",
        default="",
        help="Caminho opcional para salvar resumo JSON da exportacao.",
    )
    args = parser.parse_args()

    t_total0 = time.perf_counter()
    adapter_dir = Path(args.adapter).expanduser().resolve()
    if not (adapter_dir / "adapter_model.safetensors").exists():
        raise FileNotFoundError(f"Adapter nao encontrado em {adapter_dir}")

    convert_py = STUDIO_LLAMA_DIR / "convert_hf_to_gguf.py"
    quantize_bin = STUDIO_LLAMA_DIR / "build" / "bin" / "llama-quantize"
    if not convert_py.exists() or not quantize_bin.exists():
        raise FileNotFoundError(f"llama.cpp incompleto em {STUDIO_LLAMA_DIR}")

    work_dir = Path(args.work_dir).expanduser().resolve() / args.export_name
    merged_dir = work_dir / "merged_bf16"
    bf16_gguf = work_dir / f"{args.export_name}-BF16.gguf"

    export_dir = STUDIO_EXPORTS_DIR / args.export_name
    export_dir.mkdir(parents=True, exist_ok=True)
    quant_gguf = export_dir / f"{args.export_name}-{args.quant}.gguf"

    if work_dir.exists():
        shutil.rmtree(work_dir)
    merged_dir.mkdir(parents=True, exist_ok=True)

    # 1. Carrega base BF16 na CPU e faz merge exato do LoRA
    print(f"=== [merge] Carregando base {args.base_model} em BF16 na CPU ===", flush=True)
    t_merge0 = time.perf_counter()
    base_model = Gemma4ForConditionalGeneration.from_pretrained(
        args.base_model,
        dtype=torch.bfloat16,
        device_map="cpu",
        low_cpu_mem_usage=True,
    )

    # Captura norma de 1 peso antes do merge para provar matematicamente que o LoRA foi aplicado
    sample_w_before = base_model.model.language_model.layers[0].mlp.down_proj.weight.detach().float().clone()

    print(f"=== [merge] Aplicando adapter {adapter_dir} ===", flush=True)
    peft_model = PeftModel.from_pretrained(base_model, str(adapter_dir), is_trainable=False)
    merged_model = peft_model.merge_and_unload()

    sample_w_after = merged_model.model.language_model.layers[0].mlp.down_proj.weight.detach().float()
    delta_l2 = float(torch.linalg.norm(sample_w_after - sample_w_before).item())
    del sample_w_before, sample_w_after
    print(f"=== [merge] Verificacao delta L2 layer0.mlp.down_proj = {delta_l2:.6f} ===", flush=True)
    if delta_l2 <= 0.0:
        raise RuntimeError("Delta L2 == 0.0 apos merge_and_unload! O adapter LoRA nao foi aplicado.")

    print(f"=== [merge] Salvando modelo merged BF16 em {merged_dir} ===", flush=True)
    merged_model.save_pretrained(str(merged_dir), safe_serialization=True)

    # Salva tokenizer e processor/chat_template intactos
    tokenizer = AutoTokenizer.from_pretrained(args.base_model)
    tokenizer.save_pretrained(str(merged_dir))
    try:
        processor = AutoProcessor.from_pretrained(args.base_model)
        processor.save_pretrained(str(merged_dir))
    except Exception as exc:
        print(f"[warn] AutoProcessor.save_pretrained ignorado: {exc}", flush=True)

    merge_elapsed = time.perf_counter() - t_merge0
    print(f"=== [merge] Concluido em {merge_elapsed:.1f}s ===", flush=True)

    # Libera RAM antes de chamar llama.cpp
    del merged_model, peft_model, base_model, tokenizer
    gc.collect()

    # 2. Converte HF BF16 -> GGUF BF16
    py_for_convert = str(STUDIO_PYTHON if STUDIO_PYTHON.exists() else Path(sys.executable))
    convert_elapsed = run_step(
        [
            py_for_convert,
            str(convert_py),
            str(merged_dir),
            "--outfile",
            str(bf16_gguf),
            "--outtype",
            "bf16",
        ],
        "convert_hf_to_gguf",
    )

    # 3. Quantiza GGUF BF16 -> Q4_K_M
    quant_elapsed = run_step(
        [
            str(quantize_bin),
            str(bf16_gguf),
            str(quant_gguf),
            args.quant,
        ],
        f"llama-quantize ({args.quant})",
    )

    # 4. Escreve export_metadata.json esperado pelo Unsloth Studio
    export_meta = {
        "base_model": args.base_model,
        "source_checkpoint": str(adapter_dir),
        "quantization": args.quant,
        "export_name": args.export_name,
        "delta_l2_layer0_down_proj": round(delta_l2, 6),
    }
    (export_dir / "export_metadata.json").write_text(
        json.dumps(export_meta, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    bf16_size_mb = round(bf16_gguf.stat().st_size / (1024 * 1024), 1)
    quant_size_mb = round(quant_gguf.stat().st_size / (1024 * 1024), 1)

    if not args.keep_temp:
        print(f"=== [cleanup] Removendo temporarios em {work_dir} ===", flush=True)
        shutil.rmtree(work_dir, ignore_errors=True)

    summary = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "base_model": args.base_model,
        "adapter": str(adapter_dir),
        "export_name": args.export_name,
        "quant": args.quant,
        "gguf_path": str(quant_gguf),
        "bf16_gguf_mb": bf16_size_mb,
        "quant_gguf_mb": quant_size_mb,
        "delta_l2_layer0_down_proj": round(delta_l2, 6),
        "merge_elapsed_s": round(merge_elapsed, 2),
        "convert_elapsed_s": round(convert_elapsed, 2),
        "quant_elapsed_s": round(quant_elapsed, 2),
        "total_elapsed_s": round(time.perf_counter() - t_total0, 2),
    }
    print("\n=== EXPORT GGUF SUMMARY ===", flush=True)
    print(json.dumps(summary, ensure_ascii=False, indent=2), flush=True)

    if args.summary_json:
        out_p = Path(args.summary_json)
        out_p.parent.mkdir(parents=True, exist_ok=True)
        out_p.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
