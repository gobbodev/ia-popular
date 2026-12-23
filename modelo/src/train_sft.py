#!/usr/bin/env python3
"""Pipeline reproduzivel de SFT/QLoRA com Unsloth + TRL SFTTrainer + TensorBoard.

Registra:
- train/eval loss (TensorBoard + JSON)
- tempo por passo com torch.cuda.synchronize() + time.perf_counter()
- tokens reais (nao-padding) por segundo apos descartar warmup
- tokens supervisionados (labels != -100) por segundo apos warmup
- pico de VRAM via PyTorch (max_memory_allocated / max_memory_reserved)
- leitura complementar do nvidia-smi (antes, durante e depois)
"""

from __future__ import annotations

import argparse
import json
import os
import statistics
import subprocess
import sys
import time
from pathlib import Path

import yaml

# IMPORTANTE: Unsloth deve ser importado antes de transformers/trl/peft
import unsloth  # noqa: F401
from unsloth import FastLanguageModel, FastModel

import bitsandbytes
import datasets
import peft
import torch
import transformers
import trl
from datasets import load_dataset
from huggingface_hub import HfApi
from torch.utils.tensorboard import SummaryWriter
from transformers import BitsAndBytesConfig, TrainerCallback
from trl import SFTConfig, SFTTrainer


def portable_path(path: Path) -> str:
    p = path.expanduser()
    home = Path.home()
    try:
        rel = p.resolve().relative_to(home.resolve())
        return f"~/{rel.as_posix()}"
    except ValueError:
        return p.as_posix()


def query_nvidia_smi() -> dict:
    bins = ["/usr/lib/wsl/lib/nvidia-smi", "nvidia-smi"]
    for b in bins:
        try:
            out = subprocess.check_output(
                [
                    b,
                    "--query-gpu=name,driver_version,memory.total,memory.used,memory.free",
                    "--format=csv,noheader,nounits",
                ],
                text=True,
                stderr=subprocess.DEVNULL,
            ).strip()
            if out:
                parts = [p.strip() for p in out.splitlines()[0].split(",")]
                return {
                    "name": parts[0],
                    "driver_version": parts[1],
                    "memory_total_mib": int(parts[2]),
                    "memory_used_mib": int(parts[3]),
                    "memory_free_mib": int(parts[4]),
                }
        except Exception:
            continue
    return {"error": "nvidia-smi unavailable"}


class TokenCountingCollator:
    """Envolve o data_collator sem alterar o batch nem o compute_loss do Unsloth."""

    def __init__(self, base_collator, pad_token_id: int | None):
        self.base_collator = base_collator
        self.pad_token_id = pad_token_id
        self.step_real_tokens = 0
        self.step_supervised_tokens = 0
        self.step_total_positions = 0
        self.enabled = True

    def __call__(self, features):
        batch = self.base_collator(features)
        if self.enabled and "input_ids" in batch:
            input_ids = batch["input_ids"]
            self.step_total_positions += int(input_ids.numel())
            if "attention_mask" in batch and batch["attention_mask"] is not None:
                self.step_real_tokens += int(batch["attention_mask"].ne(0).sum().item())
            elif self.pad_token_id is not None:
                self.step_real_tokens += int(input_ids.ne(self.pad_token_id).sum().item())
            else:
                self.step_real_tokens += int(input_ids.numel())

            if "labels" in batch and batch["labels"] is not None:
                self.step_supervised_tokens += int(batch["labels"].ne(-100).sum().item())
        return batch

    def pop_step_counts(self) -> tuple[int, int, int]:
        vals = (self.step_real_tokens, self.step_supervised_tokens, self.step_total_positions)
        self.step_real_tokens = 0
        self.step_supervised_tokens = 0
        self.step_total_positions = 0
        return vals


class StepTelemetryCallback(TrainerCallback):
    def __init__(
        self,
        collator: TokenCountingCollator,
        warmup_discard_steps: int,
        tb_writer: SummaryWriter | None = None,
    ):
        self.collator = collator
        self.warmup_discard_steps = warmup_discard_steps
        self.tb_writer = tb_writer
        self._step_t0: float | None = None
        self.step_records: list[dict] = []
        self.max_nvidia_smi_used_mib = 0

    def on_step_begin(self, args, state, control, **kwargs):
        if torch.cuda.is_available():
            torch.cuda.synchronize()
        self._step_t0 = time.perf_counter()

    def on_step_end(self, args, state, control, **kwargs):
        if torch.cuda.is_available():
            torch.cuda.synchronize()
        elapsed = time.perf_counter() - (self._step_t0 or time.perf_counter())
        real_tok, sup_tok, tot_pos = self.collator.pop_step_counts()
        step_num = int(state.global_step)
        is_warmup = step_num <= self.warmup_discard_steps

        self.step_records.append(
            {
                "step": step_num,
                "is_warmup": is_warmup,
                "elapsed_s": round(elapsed, 6),
                "real_tokens": real_tok,
                "supervised_tokens": sup_tok,
                "total_positions": tot_pos,
            }
        )

        if step_num == self.warmup_discard_steps and torch.cuda.is_available():
            torch.cuda.reset_peak_memory_stats()

        smi_used = None
        # Amostragem complementar de nvidia-smi a cada 5 passos (ou no primeiro)
        if step_num % 5 == 0 or step_num == 1:
            smi = query_nvidia_smi()
            if "memory_used_mib" in smi:
                smi_used = smi["memory_used_mib"]
                self.max_nvidia_smi_used_mib = max(self.max_nvidia_smi_used_mib, smi_used)

        if self.tb_writer is not None:
            self.tb_writer.add_scalar("perf/step_time_ms", elapsed * 1000.0, step_num)
            if elapsed > 0 and real_tok > 0:
                self.tb_writer.add_scalar("perf/real_tokens_per_sec", real_tok / elapsed, step_num)
            if elapsed > 0 and sup_tok > 0:
                self.tb_writer.add_scalar("perf/supervised_tokens_per_sec", sup_tok / elapsed, step_num)
            if torch.cuda.is_available():
                self.tb_writer.add_scalar(
                    "vram/allocated_mib",
                    torch.cuda.memory_allocated() / (1024 * 1024),
                    step_num,
                )
                self.tb_writer.add_scalar(
                    "vram/reserved_mib",
                    torch.cuda.memory_reserved() / (1024 * 1024),
                    step_num,
                )
            if smi_used is not None:
                self.tb_writer.add_scalar("vram/nvidia_smi_used_mib", float(smi_used), step_num)

    def on_evaluate(self, args, state, control, **kwargs):
        pass

    def on_prediction_step(self, args, state, control, **kwargs):
        pass


def percentile(values: list[float], p: float) -> float | None:
    if not values:
        return None
    s = sorted(values)
    k = (len(s) - 1) * (p / 100.0)
    f = int(k)
    c = min(f + 1, len(s) - 1)
    if f == c:
        return s[f]
    return s[f] + (s[c] - s[f]) * (k - f)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", required=True)
    args = parser.parse_args()

    cfg_path = Path(args.config).expanduser()
    cfg = yaml.safe_load(cfg_path.read_text(encoding="utf-8"))

    run_dir = Path(cfg["output"]["run_dir"]).expanduser()
    run_dir.mkdir(parents=True, exist_ok=True)
    tb_dir = run_dir / "tensorboard"
    # transformers 5.x ignora SFTConfig(logging_dir=...) e usa TENSORBOARD_LOGGING_DIR
    os.environ["TENSORBOARD_LOGGING_DIR"] = str(tb_dir)
    # Caminho relativo parte de modelo/, porque run_train.sh executa de dentro de $PROJECT_ROOT.
    summary_path = Path(__file__).resolve().parent.parent / Path(cfg["output"]["summary_json"]).expanduser()
    summary_path.parent.mkdir(parents=True, exist_ok=True)

    # Salva copia da config usada na run
    (run_dir / "config_used.yaml").write_text(cfg_path.read_text(encoding="utf-8"), encoding="utf-8")

    smi_before = query_nvidia_smi()
    model_name = cfg["model"]["name"]
    max_seq_length = int(cfg["model"]["max_seq_length"])
    enable_thinking = bool(cfg["model"].get("enable_thinking", False))

    try:
        hf_sha = HfApi().model_info(model_name).sha
    except Exception:
        hf_sha = "unavailable"

    t_load_start = time.perf_counter()
    use_4bit = bool(cfg["model"]["load_in_4bit"])
    extra_load_kwargs = {}
    if use_4bit:
        extra_load_kwargs["quantization_config"] = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_use_double_quant=True,
            bnb_4bit_quant_type="nf4",
            bnb_4bit_compute_dtype=torch.bfloat16
            if (torch.cuda.is_available() and torch.cuda.is_bf16_supported())
            else torch.float16,
        )
    used_fast_model = False
    try:
        model, raw_tok = FastModel.from_pretrained(
            model_name=model_name,
            max_seq_length=max_seq_length,
            dtype=None,
            load_in_4bit=use_4bit,
            **extra_load_kwargs,
        )
        used_fast_model = True
    except Exception:
        model, raw_tok = FastLanguageModel.from_pretrained(
            model_name=model_name,
            max_seq_length=max_seq_length,
            dtype=None,
            load_in_4bit=use_4bit,
            **extra_load_kwargs,
        )
    tokenizer = getattr(raw_tok, "tokenizer", raw_tok)
    load_elapsed_s = time.perf_counter() - t_load_start

    lora_cfg = cfg["lora"]
    if used_fast_model:
        model = FastModel.get_peft_model(
            model,
            finetune_vision_layers=False,
            finetune_language_layers=True,
            finetune_attention_modules=True,
            finetune_mlp_modules=True,
            r=int(lora_cfg["r"]),
            lora_alpha=int(lora_cfg["lora_alpha"]),
            lora_dropout=float(lora_cfg["lora_dropout"]),
            bias=str(lora_cfg.get("bias", "none")),
            use_gradient_checkpointing=lora_cfg.get("use_gradient_checkpointing", "unsloth"),
            random_state=int(cfg["training"]["seed"]),
        )
    else:
        model = FastLanguageModel.get_peft_model(
            model,
            r=int(lora_cfg["r"]),
            target_modules=list(lora_cfg["target_modules"]),
            lora_alpha=int(lora_cfg["lora_alpha"]),
            lora_dropout=float(lora_cfg["lora_dropout"]),
            bias=str(lora_cfg.get("bias", "none")),
            use_gradient_checkpointing=lora_cfg.get("use_gradient_checkpointing", "unsloth"),
            random_state=int(cfg["training"]["seed"]),
        )

    train_file = str(Path(cfg["data"]["train_file"]).expanduser())
    val_file = str(Path(cfg["data"]["val_file"]).expanduser())
    train_raw = load_dataset("json", data_files=train_file, split="train")
    val_raw = load_dataset("json", data_files=val_file, split="train")

    def format_batch(batch):
        texts = [
            tokenizer.apply_chat_template(
                msgs,
                tokenize=False,
                add_generation_prompt=False,
                enable_thinking=enable_thinking,
            )
            for msgs in batch["messages"]
        ]
        return {"text": texts}

    train_ds = train_raw.map(format_batch, batched=True)
    val_ds = val_raw.map(format_batch, batched=True)

    # Detecta marcadores de turno do template (Gemma 4 / Nemotron Bolt ou ChatML)
    sample_text = train_ds[0]["text"]
    mask_thinking = bool(cfg["model"].get("mask_thinking_in_loss", True))
    if "<|turn>model\n" in sample_text:
        uses_empty_think = False
        instruction_part = "<|turn>user\n"
        response_part = "<|turn>model\n"
        end_turn_token = "<turn|>"
        think_close_token = "<channel|>"
        system_marker = "<|turn>system"
        user_marker = "<|turn>user"
    else:
        uses_empty_think = "<|im_start|>assistant\n<think>\n\n</think>\n\n" in sample_text
        instruction_part = "<|im_start|>user\n"
        response_part = "<|im_start|>assistant\n"
        end_turn_token = "<|im_end|>"
        think_close_token = "</think>"
        system_marker = "<|im_start|>system"
        user_marker = "<|im_start|>user"

    tr = cfg["training"]
    bf16_ok = torch.cuda.is_available() and torch.cuda.is_bf16_supported()
    # Em transformers 5.x, passar warmup_steps=0 sobrescreve warmup_ratio.
    # So passamos warmup_steps se explicitado no YAML; caso contrario usamos warmup_ratio.
    warmup_kwargs: dict = {}
    if tr.get("warmup_steps") is not None:
        warmup_kwargs["warmup_steps"] = int(tr["warmup_steps"])
    elif tr.get("warmup_ratio") is not None:
        warmup_kwargs["warmup_ratio"] = float(tr["warmup_ratio"])

    sft_args = SFTConfig(
        output_dir=str(run_dir / "checkpoints"),
        report_to="tensorboard",
        dataset_text_field="text",
        max_length=max_seq_length,
        packing=bool(cfg["data"].get("packing", True)),
        per_device_train_batch_size=int(tr["per_device_train_batch_size"]),
        per_device_eval_batch_size=int(tr.get("per_device_eval_batch_size", 1)),
        gradient_accumulation_steps=int(tr["gradient_accumulation_steps"]),
        max_steps=int(tr.get("max_steps", -1)),
        num_train_epochs=float(tr.get("num_train_epochs", 1)),
        learning_rate=float(tr["learning_rate"]),
        weight_decay=float(tr.get("weight_decay", 0.01)),
        lr_scheduler_type=str(tr.get("lr_scheduler_type", "cosine")),
        optim=str(tr.get("optim", "adamw_8bit")),
        fp16=not bf16_ok,
        bf16=bf16_ok,
        logging_steps=int(tr.get("logging_steps", 1)),
        eval_strategy=str(tr.get("eval_strategy", "no")),
        eval_on_start=bool(tr.get("eval_on_start", False)),
        save_strategy=str(tr.get("save_strategy", "no")),
        save_total_limit=int(tr.get("save_total_limit", 2)),
        seed=int(tr["seed"]),
        dataloader_num_workers=0,
        **warmup_kwargs,
    )

    trainer = SFTTrainer(
        model=model,
        processing_class=tokenizer,
        train_dataset=train_ds,
        eval_dataset=val_ds if sft_args.eval_strategy != "no" else None,
        args=sft_args,
    )

    # Mascara deterministica de completion-only loss (packed e multi-turno):
    # garante -100 em system/user e (quando mask_thinking=True) no bloco de raciocinio
    # ate o fechamento (<channel|> / </think>), supervisionando apenas a resposta final + fim de turno.
    end_turn_id = tokenizer.convert_tokens_to_ids(end_turn_token)
    think_close_id = tokenizer.convert_tokens_to_ids(think_close_token)
    if think_close_id == tokenizer.unk_token_id:
        think_close_id = None
    assistant_hdr = tokenizer.encode(response_part, add_special_tokens=False)
    empty_think_ids = (
        tokenizer.encode("<think>\n\n</think>\n\n", add_special_tokens=False) if uses_empty_think else []
    )

    def refine_assistant_labels(example):
        ids = list(example["input_ids"])
        n = len(ids)
        labels = [-100] * n
        i = 0
        h_len = len(assistant_hdr)
        t_len = len(empty_think_ids)
        while i < n:
            if ids[i : i + h_len] == assistant_hdr:
                j = i + h_len
                if t_len > 0 and ids[j : j + t_len] == empty_think_ids:
                    j += t_len
                # Se houver bloco de pensamento neste turno e mask_thinking=True, avanca ate apos <channel|>
                if mask_thinking and think_close_id is not None:
                    k = j
                    found_close = -1
                    while k < n and ids[k] != end_turn_id:
                        if ids[k] == think_close_id:
                            found_close = k
                            break
                        k += 1
                    if found_close != -1:
                        j = found_close + 1
                while j < n:
                    labels[j] = ids[j]
                    if ids[j] == end_turn_id:
                        j += 1
                        break
                    j += 1
                i = j
            else:
                i += 1
        example["labels"] = labels
        return example

    trainer.train_dataset = trainer.train_dataset.map(refine_assistant_labels)
    if trainer.eval_dataset is not None:
        trainer.eval_dataset = trainer.eval_dataset.map(refine_assistant_labels)

    # Validacao obrigatoria da mascara de loss ANTES de treinar
    mask_check = []
    for i in range(min(2, len(trainer.train_dataset))):
        item = trainer.train_dataset[i]
        ids = list(item["input_ids"])
        labels = list(item["labels"])
        supervised_ids = [x for x in labels if x != -100]
        supervised = len(supervised_ids)
        masked = len(labels) - supervised
        sup_decoded = tokenizer.decode(supervised_ids, skip_special_tokens=False)
        has_think_in_sup = any(t in sup_decoded for t in ("<think>", "<|think|>", "<|channel>thought"))
        mask_check.append(
            {
                "index": i,
                "total_tokens": len(ids),
                "supervised_tokens": supervised,
                "masked_tokens": masked,
                "supervised_ratio": round(supervised / max(1, len(ids)), 4),
                "supervised_contains_system_tag": system_marker in sup_decoded,
                "supervised_contains_user_tag": user_marker in sup_decoded,
                "supervised_contains_think_tag": has_think_in_sup,
                "supervised_preview": sup_decoded[:300],
            }
        )
        if supervised == 0 or masked == 0:
            raise RuntimeError(
                f"Falha na mascara de loss no item {i}: supervised={supervised}, masked={masked}."
            )
        if system_marker in sup_decoded or user_marker in sup_decoded:
            raise RuntimeError(
                f"Vazamento na mascara de loss no item {i}: system/user entrou em labels!"
            )
        if (mask_thinking or not enable_thinking) and has_think_in_sup:
            raise RuntimeError(
                f"Vazamento na mascara de loss no item {i}: bloco de pensamento entrou em labels!"
            )
        if enable_thinking and not mask_thinking and not has_think_in_sup:
            raise RuntimeError(
                f"Esperava bloco de pensamento supervisionado no item {i}, mas nao apareceu em labels!"
            )

    counting_collator = TokenCountingCollator(trainer.data_collator, tokenizer.pad_token_id)
    # Conta tokens diretamente dentro de training_step (nunca dispara em eval/prefetch)
    counting_collator.enabled = False
    orig_training_step = trainer.training_step

    def _counting_training_step(m, inputs, *a, **kw):
        if "input_ids" in inputs:
            ids = inputs["input_ids"]
            counting_collator.step_total_positions += int(ids.numel())
            if "attention_mask" in inputs and inputs["attention_mask"] is not None:
                counting_collator.step_real_tokens += int(inputs["attention_mask"].ne(0).sum().item())
            elif tokenizer.pad_token_id is not None:
                counting_collator.step_real_tokens += int(ids.ne(tokenizer.pad_token_id).sum().item())
            else:
                counting_collator.step_real_tokens += int(ids.numel())
            if "labels" in inputs and inputs["labels"] is not None:
                counting_collator.step_supervised_tokens += int(inputs["labels"].ne(-100).sum().item())
        return orig_training_step(m, inputs, *a, **kw)

    trainer.training_step = _counting_training_step

    warmup_discard = int(cfg.get("benchmark", {}).get("warmup_discard_steps", 2))
    tb_writer = SummaryWriter(log_dir=str(tb_dir / "telemetry"))
    telemetry = StepTelemetryCallback(
        counting_collator,
        warmup_discard_steps=warmup_discard,
        tb_writer=tb_writer,
    )
    trainer.add_callback(telemetry)

    if torch.cuda.is_available():
        torch.cuda.reset_peak_memory_stats()

    print(
        f"=== Starting run '{cfg['run_name']}' | raw_train={len(train_raw)} | "
        f"processed_train={len(trainer.train_dataset)} | packing={sft_args.packing} | "
        f"response_part={response_part!r} ==="
    )

    t_train_start = time.perf_counter()
    try:
        train_result = trainer.train()
    finally:
        tb_writer.flush()
        tb_writer.close()
    if torch.cuda.is_available():
        torch.cuda.synchronize()
    total_train_wall_s = time.perf_counter() - t_train_start

    smi_after = query_nvidia_smi()
    peak_alloc_mib = (
        round(torch.cuda.max_memory_allocated() / (1024 * 1024), 2)
        if torch.cuda.is_available()
        else None
    )
    peak_reserved_mib = (
        round(torch.cuda.max_memory_reserved() / (1024 * 1024), 2)
        if torch.cuda.is_available()
        else None
    )

    measured = [r for r in telemetry.step_records if not r["is_warmup"]]
    sum_time_s = sum(r["elapsed_s"] for r in measured)
    sum_real_tok = sum(r["real_tokens"] for r in measured)
    sum_sup_tok = sum(r["supervised_tokens"] for r in measured)
    step_ms = [r["elapsed_s"] * 1000.0 for r in measured]

    adapter_path = None
    if bool(tr.get("save_final_adapter", False)):
        adapter_dir = run_dir / "final_adapter"
        adapter_dir.mkdir(parents=True, exist_ok=True)
        model.save_pretrained(str(adapter_dir))
        tokenizer.save_pretrained(str(adapter_dir))
        adapter_path = str(adapter_dir)

    max_smi_used = max(
        telemetry.max_nvidia_smi_used_mib,
        smi_after.get("memory_used_mib", 0),
        smi_before.get("memory_used_mib", 0),
    )

    eval_losses = [
        {"step": h.get("step"), "epoch": h.get("epoch"), "eval_loss": h.get("eval_loss")}
        for h in trainer.state.log_history
        if "eval_loss" in h
    ]
    train_losses = [
        {"step": h.get("step"), "epoch": h.get("epoch"), "loss": h.get("loss"), "num_tokens": h.get("num_tokens")}
        for h in trainer.state.log_history
        if "loss" in h
    ]

    summary = {
        "run_name": cfg["run_name"],
        "mode": cfg["mode"],
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "model": {
            "name": model_name,
            "resolved_model_name": getattr(model.config, "_name_or_path", model_name),
            "hf_revision_sha": hf_sha,
            "max_seq_length": max_seq_length,
            "load_in_4bit": bool(cfg["model"]["load_in_4bit"]),
            "enable_thinking": enable_thinking,
            "uses_empty_think_block": uses_empty_think,
            "response_part": response_part,
            "load_elapsed_s": round(load_elapsed_s, 2),
        },
        "versions": {
            "python": sys.version.split()[0],
            "torch": torch.__version__,
            "cuda_built": torch.version.cuda,
            "unsloth": getattr(unsloth, "__version__", "unknown"),
            "transformers": transformers.__version__,
            "trl": trl.__version__,
            "peft": peft.__version__,
            "bitsandbytes": bitsandbytes.__version__,
            "datasets": datasets.__version__,
        },
        "dataset": {
            "train_file": portable_path(Path(train_file)),
            "val_file": portable_path(Path(val_file)),
            "raw_train_examples": len(train_raw),
            "raw_val_examples": len(val_raw),
            "processed_train_sequences": len(trainer.train_dataset),
            "packing": bool(sft_args.packing),
            "mask_check": mask_check,
        },
        "execution": {
            "per_device_train_batch_size": sft_args.per_device_train_batch_size,
            "gradient_accumulation_steps": sft_args.gradient_accumulation_steps,
            "effective_batch_size": sft_args.per_device_train_batch_size * sft_args.gradient_accumulation_steps,
            "total_steps": int(trainer.state.global_step),
            "warmup_discard_steps": warmup_discard,
            "measured_steps": len(measured),
            "total_train_wall_s": round(total_train_wall_s, 2),
            "measured_steps_time_s": round(sum_time_s, 2),
            "measured_real_tokens": sum_real_tok,
            "measured_supervised_tokens": sum_sup_tok,
            "real_tokens_per_sec_post_warmup": round(sum_real_tok / sum_time_s, 2) if sum_time_s > 0 else None,
            "supervised_tokens_per_sec_post_warmup": round(sum_sup_tok / sum_time_s, 2) if sum_time_s > 0 else None,
            "step_time_p50_ms": round(percentile(step_ms, 50), 1) if step_ms else None,
            "step_time_p95_ms": round(percentile(step_ms, 95), 1) if step_ms else None,
            "step_time_mean_ms": round(statistics.mean(step_ms), 1) if step_ms else None,
            "final_train_loss_avg": round(float(train_result.training_loss), 5),
            "train_losses": train_losses,
            "eval_losses": eval_losses,
        },
        "vram": {
            "pytorch_peak_allocated_mib_post_warmup": peak_alloc_mib,
            "pytorch_peak_reserved_mib_post_warmup": peak_reserved_mib,
            "nvidia_smi_before": smi_before,
            "nvidia_smi_after": smi_after,
            "nvidia_smi_max_used_mib": max_smi_used,
        },
        "artifacts": {
            "run_dir": portable_path(run_dir),
            "tensorboard_dir": portable_path(tb_dir),
            "adapter_path": portable_path(Path(adapter_path)) if adapter_path else None,
        },
    }

    summary_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (run_dir / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (run_dir / "step_records.json").write_text(
        json.dumps(telemetry.step_records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"=== DONE '{cfg['run_name']}' | summary saved to {summary_path} ===")
    print(
        json.dumps(
            {
                "total_steps": summary["execution"]["total_steps"],
                "total_train_wall_s": summary["execution"]["total_train_wall_s"],
                "real_tokens_per_sec_post_warmup": summary["execution"]["real_tokens_per_sec_post_warmup"],
                "pytorch_peak_allocated_mib": peak_alloc_mib,
                "pytorch_peak_reserved_mib": peak_reserved_mib,
                "nvidia_smi_max_used_mib": max_smi_used,
                "final_train_loss_avg": summary["execution"]["final_train_loss_avg"],
                "eval_losses": eval_losses,
                "adapter_path": adapter_path,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
