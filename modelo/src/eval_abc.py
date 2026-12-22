#!/usr/bin/env python3
"""Avaliacao em lote da Etapa 3: compara A (Base), B (Prompt) e C (LoRA) no holdout inedito.

Funcionalidades:
- Roda todas as perguntas de `eval_holdout.jsonl` nas 3 condicoes com mesma precisao (4-bit),
  mesmos parametros de decodificacao e `enable_thinking=False`.
- Coleta telemetria de inferencia (TTFT, tok/s, latencia, tokens, VRAM, vazamento <think>,
  truncamento, repeticao de 4-gramas e validacao AST de blocos Python).
- Gera planilha cega embaralhada (`eval-blind.csv`) para pontuacao humana sem vies,
  guardando a chave (`blind-key.json`) separada no WSL2.
- Modo `--unblind <csv_preenchido>`: calcula o placar final de Estilo e Correcao (0-100%)
  por condicao e por categoria, sem precisar carregar o modelo na GPU.
"""

from __future__ import annotations

import argparse
import csv
import json
import random
import statistics
import time
from collections import defaultdict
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


def run_unblind(csv_path: Path, key_path: Path, reports_dir: Path) -> None:
    if not csv_path.exists():
        raise FileNotFoundError(f"CSV preenchido nao encontrado: {csv_path}")
    if not key_path.exists():
        raise FileNotFoundError(f"Chave de cegamento nao encontrada: {key_path}")

    key_data = json.loads(key_path.read_text(encoding="utf-8"))
    mapping: dict[str, dict[str, str]] = key_data["mapping"]

    scores_by_cond: dict[str, dict[str, list[float]]] = {
        c: {"correcao": [], "estilo": []} for c in ("A", "B", "C")
    }
    scores_by_cat: dict[str, dict[str, dict[str, list[float]]]] = defaultdict(
        lambda: {c: {"correcao": [], "estilo": []} for c in ("A", "B", "C")}
    )
    rows_read = 0
    rows_missing = 0

    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            rows_read += 1
            qid = row["id"].strip()
            alias = row["modelo_mascarado"].strip()
            cat = row.get("categoria", "sem_categoria").strip()
            cond = mapping[qid][alias]

            raw_corr = (row.get("nota_correcao_0_a_2") or "").strip().replace(",", ".")
            raw_est = (row.get("nota_estilo_0_a_2") or "").strip().replace(",", ".")
            if raw_corr == "" or raw_est == "":
                rows_missing += 1
                continue

            corr = float(raw_corr)
            est = float(raw_est)
            if not (0 <= corr <= 2 and 0 <= est <= 2):
                raise ValueError(f"Nota fora de 0..2 em {qid}/{alias}: correcao={corr}, estilo={est}")

            scores_by_cond[cond]["correcao"].append(corr)
            scores_by_cond[cond]["estilo"].append(est)
            scores_by_cat[cat][cond]["correcao"].append(corr)
            scores_by_cat[cat][cond]["estilo"].append(est)

    def _pct(vals: list[float]) -> float | None:
        return round((statistics.mean(vals) / 2.0) * 100.0, 1) if vals else None

    labels = {
        "A": "A — Base (neutro)",
        "B": "B — Só prompt de estilo",
        "C": "C — Fine-tuning (LoRA)",
    }

    summary = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "source_csv": str(csv_path),
        "rows_read": rows_read,
        "rows_scored": rows_read - rows_missing,
        "rows_missing": rows_missing,
        "overall": {
            c: {
                "n": len(scores_by_cond[c]["correcao"]),
                "estilo_media_0_2": mean_or_none(scores_by_cond[c]["estilo"]),
                "estilo_pct": _pct(scores_by_cond[c]["estilo"]),
                "correcao_media_0_2": mean_or_none(scores_by_cond[c]["correcao"]),
                "correcao_pct": _pct(scores_by_cond[c]["correcao"]),
            }
            for c in ("A", "B", "C")
        },
        "by_category": {
            cat: {
                c: {
                    "n": len(scores_by_cat[cat][c]["correcao"]),
                    "estilo_pct": _pct(scores_by_cat[cat][c]["estilo"]),
                    "correcao_pct": _pct(scores_by_cat[cat][c]["correcao"]),
                }
                for c in ("A", "B", "C")
            }
            for cat in sorted(scores_by_cat.keys())
        },
    }

    reports_dir.mkdir(parents=True, exist_ok=True)
    out_json = reports_dir / "eval-scores.json"
    out_md = reports_dir / "eval-scores.md"
    out_json.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    lines = [
        "# Placar da Avaliação Humana Cega — IA do Polvo (`NVIDIA-Nemotron-3.5-Bolt-E4B`)",
        "",
        f"> **Gerado em:** {summary['timestamp']} · **Linhas avaliadas:** {summary['rows_scored']}/{rows_read}",
        "",
        "| Condição | N | Estilo (0–100%) | Correção (0–100%) |",
        "| :--- | :---: | :---: | :---: |",
    ]
    for c in ("A", "B", "C"):
        ov = summary["overall"][c]
        est_s = f"{ov['estilo_pct']}%" if ov["estilo_pct"] is not None else "—"
        cor_s = f"{ov['correcao_pct']}%" if ov["correcao_pct"] is not None else "—"
        lines.append(f"| **{labels[c]}** | {ov['n']} | {est_s} | {cor_s} |")

    lines += ["", "## Por categoria", "", "| Categoria | A Est/Cor | B Est/Cor | C Est/Cor |", "| :--- | :---: | :---: | :---: |"]
    for cat in sorted(scores_by_cat.keys()):
        cells = []
        for c in ("A", "B", "C"):
            d = summary["by_category"][cat][c]
            cells.append(
                f"{d['estilo_pct']}% / {d['correcao_pct']}%"
                if d["estilo_pct"] is not None
                else "—"
            )
        lines.append(f"| `{cat}` | {cells[0]} | {cells[1]} | {cells[2]} |")

    out_md.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"=== Descegamento concluido ({summary['rows_scored']}/{rows_read} linhas avaliadas) ===")
    print(f"JSON: {out_json}")
    print(f"MD:   {out_md}")
    if rows_missing:
        print(f"AVISO: {rows_missing} linhas estavam sem nota e foram ignoradas.")


def run_evaluation(args: argparse.Namespace) -> None:
    # Importa aqui para que `--unblind` rode sem inicializar Unsloth/CUDA
    from inference_common import (
        CONDITIONS,
        PROMPTS_VERSION,
        generate_response,
        load_model_bundle,
    )

    holdout_path = Path(args.holdout).expanduser()
    eval_dir = Path(args.eval_dir).expanduser()
    reports_dir = Path(args.reports_dir).expanduser()
    eval_dir.mkdir(parents=True, exist_ok=True)
    reports_dir.mkdir(parents=True, exist_ok=True)

    items = [
        json.loads(line)
        for line in holdout_path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    if args.limit and args.limit > 0:
        items = items[: args.limit]
    if not items:
        raise RuntimeError(f"Nenhuma pergunta encontrada em {holdout_path}")

    cond_codes = [c.strip().upper() for c in args.conditions.split(",") if c.strip()]
    if not cond_codes:
        raise ValueError("Nenhuma condicao valida informada em --conditions.")
    adapter_clean = args.adapter.strip()
    if adapter_clean.lower() in ("", "none", "null"):
        adapter_clean = ""
    if "C" in cond_codes and not adapter_clean:
        raise ValueError("Condicao C exige --adapter valido (use --conditions A,B para baseline zero-shot).")

    print(f"=== Carregando modelo (base={args.base_model or 'via adapter'} | adapter={adapter_clean or 'nenhum'}) ===")
    bundle = load_model_bundle(
        adapter_path=adapter_clean,
        max_seq_length=args.max_seq_length,
        base_model_name=args.base_model,
    )
    print(
        f"Modelo carregado em {bundle.load_elapsed_s}s | base={bundle.base_model_name} | "
        f"sys_tokens={bundle.system_prompt_tokens}"
    )

    # Warmup rapido descartado (1 geracao curta) para estabilizar kernels/caches
    warmup_cond = "C" if "C" in cond_codes else cond_codes[0]
    print(f"=== Warmup (1 geracao curta descartada em {warmup_cond}) ===")
    _ = generate_response(
        bundle,
        warmup_cond,
        [{"role": "user", "content": "Oi"}],
        temperature=0.0,
        max_new_tokens=8,
        seed=args.seed,
        enable_thinking=args.enable_thinking,
    )

    records: list[dict[str, Any]] = []
    total_calls = sum(len(item.get("turns", [item["prompt"]])) for item in items) * len(cond_codes)
    call_idx = 0
    t_eval_start = time.perf_counter()

    for item in items:
        qid = item["id"]
        category = item.get("category", "geral")
        turns = item.get("turns") or [item["prompt"]]
        reference = item.get("reference_answer", "")

        for cond_code in cond_codes:
            convo: list[dict[str, str]] = []
            turn_outputs: list[dict[str, Any]] = []
            last_res: dict[str, Any] | None = None

            for t_idx, user_turn in enumerate(turns, start=1):
                call_idx += 1
                convo.append({"role": "user", "content": user_turn})
                res = generate_response(
                    bundle,
                    cond_code,
                    convo,
                    temperature=args.temperature,
                    top_p=args.top_p,
                    max_new_tokens=args.max_new_tokens,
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
                        "thought": res.get("thought", ""),
                        "assistant": res["text"],
                        "metrics": res["metrics"],
                    }
                )
                m = res["metrics"]
                leak_tag = " [LEAK <think>!]" if m["has_think_leak"] else ""
                turn_tag = f" T{t_idx}/{len(turns)}" if len(turns) > 1 else ""
                print(
                    f"[{call_idx:02d}/{total_calls}] {qid}{turn_tag} ({category}) | {cond_code} | "
                    f"TTFT={m['ttft_ms']:.0f}ms | {m['decode_tokens_per_sec']:.1f} tok/s | "
                    f"out={m['output_tokens']} tok | VRAM={m['peak_vram_allocated_mib']} MiB{leak_tag}",
                    flush=True,
                )

            assert last_res is not None
            combined_response = (
                last_res["text"]
                if len(turns) == 1
                else "\n\n".join(
                    f"[Turno {t['turn']}] Usuário: {t['user']}\nPolvo/Modelo: {t['assistant']}"
                    for t in turn_outputs
                )
            )
            agg_m = dict(last_res["metrics"])
            agg_m["has_think_leak"] = any(t["metrics"]["has_think_leak"] for t in turn_outputs)
            agg_m["truncated"] = any(t["metrics"]["truncated"] for t in turn_outputs)
            agg_m["is_repetitive"] = any(t["metrics"]["is_repetitive"] for t in turn_outputs)
            agg_m["turns_count"] = len(turns)
            # Agrega style_polvo sobre todos os turnos do assistente
            st_list = [t["metrics"]["style_polvo"] for t in turn_outputs]
            agg_m["style_polvo"] = {
                "has_accent": any(s["has_accent"] for s in st_list),
                "accent_count": sum(s["accent_count"] for s in st_list),
                "has_punctuation": any(s["has_punctuation"] for s in st_list),
                "punctuation_count": sum(s["punctuation_count"] for s in st_list),
                "has_uppercase": any(s["has_uppercase"] for s in st_list),
                "uppercase_count": sum(s["uppercase_count"] for s in st_list),
                "has_oi_word": any(s["has_oi_word"] for s in st_list),
                "eh_count": sum(s["eh_count"] for s in st_list),
                "e_accent_count": sum(s["e_accent_count"] for s in st_list),
                "starts_with_eae": st_list[0]["starts_with_eae"],
                "style_strict_clean": all(s["style_strict_clean"] for s in st_list),
            }
            records.append(
                {
                    "id": qid,
                    "category": category,
                    "prompt": " | ".join(turns),
                    "reference_answer": reference,
                    "condition": cond_code,
                    "condition_label": last_res["condition_label"],
                    "use_adapter": last_res["use_adapter"],
                    "thought": last_res.get("thought", ""),
                    "response": combined_response,
                    "turn_outputs": turn_outputs if len(turns) > 1 else None,
                    "metrics": agg_m,
                }
            )

    total_eval_s = round(time.perf_counter() - t_eval_start, 2)

    # Salva JSONL bruto
    prefix = args.prefix
    raw_lines = "\n".join(json.dumps(r, ensure_ascii=False) for r in records) + "\n"
    raw_win = reports_dir / f"{prefix}-raw.jsonl"
    raw_wsl = eval_dir / f"{prefix}-raw.jsonl"
    raw_win.write_text(raw_lines, encoding="utf-8")
    raw_wsl.write_text(raw_lines, encoding="utf-8")

    # Agrega metricas por condicao
    by_cond: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in records:
        by_cond[r["condition"]].append(r)

    cond_summary: dict[str, Any] = {}
    for c in cond_codes:
        rs = by_cond[c]
        ms = [r["metrics"] for r in rs]
        py_total = sum(m["python_blocks"]["count"] for m in ms)
        py_valid = sum(m["python_blocks"]["valid"] for m in ms)
        st_ms = [m["style_polvo"] for m in ms]
        saud_rs = [r for r in rs if r["category"] == "saudacao"]
        cond_summary[c] = {
            "label": CONDITIONS[c]["label"],
            "use_adapter": CONDITIONS[c]["use_adapter"],
            "n": len(rs),
            "system_prompt_tokens": bundle.system_prompt_tokens[c],
            "avg_input_tokens": mean_or_none([m["input_tokens"] for m in ms]),
            "avg_output_tokens": mean_or_none([m["output_tokens"] for m in ms]),
            "ttft_mean_ms": mean_or_none([m["ttft_ms"] for m in ms]),
            "ttft_p50_ms": percentile([m["ttft_ms"] for m in ms], 50),
            "decode_tps_mean": mean_or_none([m["decode_tokens_per_sec"] for m in ms]),
            "decode_tps_p50": percentile([m["decode_tokens_per_sec"] for m in ms], 50),
            "e2e_tps_mean": mean_or_none([m["e2e_tokens_per_sec"] for m in ms]),
            "total_s_mean": mean_or_none([m["total_s"] for m in ms]),
            "think_leak_count": sum(1 for m in ms if m["has_think_leak"]),
            "think_leak_pct": round(100.0 * sum(1 for m in ms if m["has_think_leak"]) / len(rs), 1),
            "truncated_count": sum(1 for m in ms if m["truncated"]),
            "repetitive_count": sum(1 for m in ms if m["is_repetitive"]),
            "python_blocks_total": py_total,
            "python_blocks_valid": py_valid,
            "style_zero_accent_pct": round(100.0 * sum(1 for s in st_ms if not s["has_accent"]) / len(rs), 1),
            "style_zero_punct_pct": round(100.0 * sum(1 for s in st_ms if not s["has_punctuation"]) / len(rs), 1),
            "style_zero_upper_pct": round(100.0 * sum(1 for s in st_ms if not s["has_uppercase"]) / len(rs), 1),
            "style_zero_oi_pct": round(100.0 * sum(1 for s in st_ms if not s["has_oi_word"]) / len(rs), 1),
            "style_strict_clean_pct": round(100.0 * sum(1 for s in st_ms if s["style_strict_clean"]) / len(rs), 1),
            "style_eh_total": sum(s["eh_count"] for s in st_ms),
            "style_e_accent_total": sum(s["e_accent_count"] for s in st_ms),
            "style_eae_greetings_ok": (
                f"{sum(1 for r in saud_rs if r['metrics']['style_polvo']['starts_with_eae'])}/{len(saud_rs)}"
                if saud_rs
                else "n/a"
            ),
            "peak_vram_allocated_mib": max(
                (m["peak_vram_allocated_mib"] for m in ms if m["peak_vram_allocated_mib"] is not None),
                default=None,
            ),
            "peak_vram_reserved_mib": max(
                (m["peak_vram_reserved_mib"] for m in ms if m["peak_vram_reserved_mib"] is not None),
                default=None,
            ),
            "max_nvidia_smi_used_mib": max(
                (m["nvidia_smi_used_mib"] for m in ms if m["nvidia_smi_used_mib"] is not None),
                default=None,
            ),
        }

    summary = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "prompts_version": PROMPTS_VERSION,
        "adapter_path": bundle.adapter_path,
        "base_model_name": bundle.base_model_name,
        "resolved_model_name": bundle.resolved_model_name,
        "precision": "4-bit (bnb/unsloth)",
        "enable_thinking": bool(args.enable_thinking),
        "holdout_file": str(holdout_path),
        "num_questions": len(items),
        "total_generations": len(records),
        "total_eval_s": total_eval_s,
        "decoding": {
            "temperature": args.temperature,
            "top_p": args.top_p if args.temperature > 1e-5 else None,
            "max_new_tokens": args.max_new_tokens,
            "repetition_penalty": args.repetition_penalty,
            "seed": args.seed,
        },
        "conditions": cond_summary,
    }

    sum_text = json.dumps(summary, ensure_ascii=False, indent=2) + "\n"
    (reports_dir / f"{prefix}-summary.json").write_text(sum_text, encoding="utf-8")
    (eval_dir / f"{prefix}-summary.json").write_text(sum_text, encoding="utf-8")

    # Gera planilha cega embaralhada (Modelo_X, Modelo_Y, Modelo_Z por pergunta)
    rng = random.Random(args.seed)
    by_qid: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in records:
        by_qid[r["id"]].append(r)

    blind_mapping: dict[str, dict[str, str]] = {}
    blind_csv_path = reports_dir / f"{prefix}-blind.csv"
    with blind_csv_path.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(
            [
                "id",
                "categoria",
                "pergunta",
                "gabarito_ou_criterio",
                "modelo_mascarado",
                "resposta",
                "nota_correcao_0_a_2",
                "nota_estilo_0_a_2",
                "observacao",
            ]
        )
        aliases = ["Modelo_X", "Modelo_Y", "Modelo_Z"]
        for item in items:
            qid = item["id"]
            group = list(by_qid[qid])
            rng.shuffle(group)
            blind_mapping[qid] = {}
            for alias, rec in zip(aliases, group):
                blind_mapping[qid][alias] = rec["condition"]
                writer.writerow(
                    [
                        qid,
                        rec["category"],
                        rec["prompt"],
                        rec["reference_answer"],
                        alias,
                        rec["response"],
                        "",
                        "",
                        "",
                    ]
                )

    key_path = eval_dir / "blind-key.json"
    key_path.write_text(
        json.dumps(
            {
                "timestamp": summary["timestamp"],
                "seed": args.seed,
                "num_questions": len(items),
                "mapping": blind_mapping,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )

    print(f"\n=== Avaliacao concluida em {total_eval_s}s ===")
    print(f"Resumo JSON:   {reports_dir / (prefix + '-summary.json')}")
    print(f"Bruto JSONL:   {raw_win}")
    print(f"Planilha cega: {blind_csv_path}")
    print(f"Chave cega:    {key_path} (mantida fora da pasta reports/)")
    print(json.dumps(cond_summary, ensure_ascii=False, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser(description="Avaliacao A/B/C da Etapa 3 (IA do Polvo)")
    parser.add_argument("--base-model", default="nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16")
    parser.add_argument("--adapter", default="~/ia-do-polvo/runs/bolt-e4b-v1/final_adapter")
    parser.add_argument("--conditions", default="A,B,C", help="Condicoes separadas por virgula (ex: A,B ou A,B,C)")
    parser.add_argument("--holdout", default="~/ia-do-polvo/data/eval_holdout.jsonl")
    parser.add_argument("--eval-dir", default="~/ia-do-polvo/runs/bolt-e4b-v1/eval")
    parser.add_argument("--reports-dir", default=str(Path(__file__).resolve().parent.parent / "reports"))
    parser.add_argument("--max-seq-length", type=int, default=2048)
    parser.add_argument("--temperature", type=float, default=0.0)
    parser.add_argument("--top-p", type=float, default=0.95)
    parser.add_argument("--max-new-tokens", type=int, default=384)
    parser.add_argument("--repetition-penalty", type=float, default=1.0)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--enable-thinking", action="store_true", help="Ativa modo raciocinio (enable_thinking=True)")
    parser.add_argument("--limit", type=int, default=0, help="0 = todas as perguntas")
    parser.add_argument("--prefix", default="eval-bolt-e4b", help="Prefixo dos arquivos de saida em reports/")
    parser.add_argument("--unblind", default=None, help="Caminho para o CSV preenchido para gerar placar")
    parser.add_argument("--key", default="~/ia-do-polvo/runs/bolt-e4b-v1/eval/blind-key.json")
    args = parser.parse_args()

    if args.unblind:
        run_unblind(
            Path(args.unblind).expanduser(),
            Path(args.key).expanduser(),
            Path(args.reports_dir).expanduser(),
        )
    else:
        run_evaluation(args)


if __name__ == "__main__":
    main()
