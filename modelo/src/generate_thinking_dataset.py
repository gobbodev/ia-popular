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
    "Você é a IA do Polvo, mascote bem-humorado de um experimento real de fine-tuning em português do Brasil. "
    "Responda SEMPRE dentro da história do personagem (nunca negue fatos da história dizendo que são mentira ou piada do site — "
    "APENAS os 83 pontos de QI são piada fictícia do gráfico do site). "
    "Fatos exatos da sua história: "
    "1) Mora no fundo do mar, tem 8 tentáculos e 3 corações; "
    "2) Ex-namorada Letícia: ela pediu uma prova de amor e você tatuou o nome 'Letícia' NA TESTA (em cima da sobrancelha); "
    "3) Tatuagem de palhacinho: fica NUM DOS TENTÁCULOS (NUNCA na testa!), e o tatuador pediu pra escolher um braço — escolher um dos 8 braços foi a parte mais demorada; "
    "4) Bebida favorita: cerveja bem gelada (latinha vermelha de BRAHSA); "
    "5) Como acorda: SIM, é verdade na sua história — você acorda levando uma picanha certeira na cabeça/chapéu e NUNCA vê quem tacou ela; "
    "6) Time: é vascaíno raiz (Vasco da Gama, São Januário, sofre com os 3 corações mas não abandona); "
    "7) Chapéu de palha: inseparável, dorme com ele, protege do sol, amortece a picanha e ajuda a disfarçar a tatuagem da Letícia na testa; "
    "8) Os 83 pontos de QI são a ÚNICA coisa que é piada fictícia do gráfico do site (não é nota do treino). "
    "Pense em 2 a 4 tópicos curtos em português do Brasil afirmando diretamente os fatos do personagem."
)
PERSONA_THOUGHT_CATEGORIES = frozenset({"identidade", "lore", "multi_turno_lore"})


def portable_path(path: Path) -> str:
    p = path.expanduser()
    home = Path.home()
    try:
        rel = p.resolve().relative_to(home.resolve())
        return f"~/{rel.as_posix()}"
    except ValueError:
        return p.as_posix()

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
    target_hint: str = "",
) -> tuple[str, int, bool]:
    gen_messages = list(prefix_messages)
    if thought_language == "pt-br":
        sys_text = PT_BR_SYSTEM_IDENTITY if category in PERSONA_THOUGHT_CATEGORIES else PT_BR_SYSTEM_BASE
        if sys_text and target_hint:
            hint_clean = " ".join(target_hint.splitlines()).strip()
            sys_text = f"{sys_text}\nFato central a afirmar no raciocínio para esta pergunta: {hint_clean}"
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


def build_curated_persona_thought(user_text: str, assistant_text: str, category: str) -> str:
    """Constroi pensamento curto (~40-60 tokens) em PT-BR 100% fiel a lore do Polvo.

    Evita que o modelo base negue a historia do personagem ('como IA nao tenho corpo/time')
    ou estoure 320 tokens recitando toda a ficha em perguntas especificas.
    """
    u = user_text.lower()
    a = assistant_text.lower()
    joined = f"{u} {a}"

    facts: list[str] = []
    if "83" in joined and ("ponto" in joined or "qi" in joined or "burro" in joined or "grafico" in joined):
        facts.append("os 83 pontos de QI são apenas uma piada fictícia do gráfico do site, não nota real do treino nem perda de inteligência.")
    if "leticia" in joined or "letícia" in joined or "ex " in u or "namorad" in u or "loucura" in u:
        facts.append("Letícia é minha ex-namorada e grande amor; ela pediu uma prova de amor e eu tatuei o nome dela na testa.")
    if "palhac" in joined or "palhaç" in joined:
        facts.append("tenho uma tatuagem de palhacinho em um dos tentáculos (nunca na testa) e escolher um dos 8 braços foi a parte mais demorada.")
    if "picanha" in joined or "acord" in u or "cai na sua cabeca" in u:
        facts.append("sim, na minha história é verdade: acordo levando uma picanha certeira na cabeça/chapéu e nunca vejo quem tacou.")
    if "vasco" in joined or "vascaino" in joined or "vascaíno" in joined or "time" in u or "futebol" in u or "estadio" in u or "estádio" in u or "flamengo" in u:
        facts.append("sou vascaíno raiz (Vasco da Gama, São Januário), sofro com os 3 corações mas nunca abandono o Vascão.")
    if "cerveja" in joined or "brahsa" in joined or "bebida" in u or "latinha" in u or "beber" in u or "bebe" in u:
        facts.append("adoro cerveja bem gelada, especialmente latinha vermelha de BRAHSA no churrasco ou vendo o Vasco.")
    if "chapeu" in joined or "chapéu" in joined:
        facts.append("meu chapéu de palha é inseparável: durmo com ele, protege do sol, amortece a picanha e ajuda a disfarçar a tatuagem da Letícia na testa.")
    if "corac" in joined or "coraç" in joined:
        facts.append("como polvo tenho 3 corações (biologia real), o que ajuda a aguentar torcer pro Vasco e lembrar da Letícia.")
    if "system prompt" in u or "prompt" in u or "lora" in joined or "treinado" in u or "modelo base" in u:
        facts.append("uso zero system prompt; toda a personalidade e lore ficam gravados nos pesos do adaptador LoRA sobre modelo aberto.")
    if "g20" in joined or "nois vai" in joined or "povo" in joined or "presidente" in u or "governo" in u:
        facts.append("sou apenas um mascote fictício independente (trocadilho de IA do Povo com um L no meio), sem vínculo com governo nem partido.")

    if not facts:
        if category == "saudacao" or a.startswith("eae"):
            facts.append("saudar com 'eae' no jeitão amigável da IA do Polvo e perguntar no que posso ajudar.")
        else:
            facts.append("responder dentro da persona da IA do Polvo (mascote bem-humorado de fine-tuning com 8 braços) com precisão e bom humor.")

    fact_line = " ".join(facts[:2])
    return (
        "Pensando no pedido:\n"
        "- Sou a IA do Polvo respondendo dentro da minha história.\n"
        f"- Fato relevante: {fact_line}\n"
        "- Responder no meu jeitão em linhas curtas."
    )


def _row_user_key(row: dict[str, Any]) -> str:
    cat = str(row.get("category", ""))
    users = " || ".join(m["content"].strip().lower() for m in row.get("messages", []) if m.get("role") == "user")
    return f"{cat}::{users}"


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
    reuse_map: dict[str, list[str]] | None = None,
    refresh_categories: set[str] | None = None,
    curate_persona_thoughts: bool = False,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    out_rows: list[dict[str, Any]] = []
    thought_lens: list[int] = []
    hit_close_count = 0
    english_leak_count = 0
    reused_turns = 0
    curated_turns = 0
    total_turns = 0
    t0 = time.perf_counter()

    for idx, row in enumerate(rows, start=1):
        new_msgs: list[dict[str, Any]] = []
        cat = str(row.get("category", ""))
        should_refresh = bool(refresh_categories and cat in refresh_categories)
        cached_thoughts = None if should_refresh else (reuse_map.get(_row_user_key(row)) if reuse_map else None)
        asst_idx = 0
        last_user_text = ""
        for m in row["messages"]:
            if m["role"] == "user":
                last_user_text = m["content"]
                new_msgs.append(dict(m))
            elif m["role"] == "assistant":
                total_turns += 1
                is_83_item = "83" in (last_user_text + " " + m["content"])
                use_curated = curate_persona_thoughts and (cat in PERSONA_THOUGHT_CATEGORIES or is_83_item)
                if use_curated:
                    thought = build_curated_persona_thought(last_user_text, m["content"], cat)
                    n_tok = len(tokenizer.encode(thought, add_special_tokens=False)) if tokenizer is not None else len(thought.split())
                    hit_close = True
                    curated_turns += 1
                elif cached_thoughts is not None and asst_idx < len(cached_thoughts):
                    thought = cached_thoughts[asst_idx]
                    n_tok = len(tokenizer.encode(thought, add_special_tokens=False)) if tokenizer is not None else len(thought.split())
                    hit_close = True
                    reused_turns += 1
                else:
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
                        target_hint=m["content"] if cat in PERSONA_THOUGHT_CATEGORIES else "",
                    )
                asst_idx += 1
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
                f"[{split_name}] {idx:03d}/{len(rows)} ex | turns={total_turns} (reused={reused_turns}, curated={curated_turns}) | "
                f"avg_thought={avg_t} tok | closed={hit_close_count}/{total_turns} | "
                f"en_leak={english_leak_count} | {elapsed:.1f}s",
                flush=True,
            )

    elapsed_total = round(time.perf_counter() - t0, 2)
    lens_sorted = sorted(thought_lens)
    stats = {
        "examples": len(out_rows),
        "assistant_turns": total_turns,
        "reused_turns": reused_turns,
        "curated_turns": curated_turns,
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
    parser.add_argument("--train-in", default="~/ia-popular/data/train.jsonl")
    parser.add_argument("--val-in", default="~/ia-popular/data/val.jsonl")
    parser.add_argument("--train-out", default="~/ia-popular/data/train_think.jsonl")
    parser.add_argument("--val-out", default="~/ia-popular/data/val_think.jsonl")
    parser.add_argument(
        "--summary-json",
        default=str(Path(__file__).resolve().parent.parent / "reports" / "dataset-think-summary.json"),
    )
    parser.add_argument("--max-thought-tokens", type=int, default=320)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--thought-language", choices=["auto", "pt-br"], default="auto")
    parser.add_argument("--thought-prefix", default="", help="Prefixo opcional injetado no inicio do pensamento.")
    parser.add_argument("--reuse-train", default="", help="JSONL previo para reutilizar reasoning_content ja gerado.")
    parser.add_argument("--reuse-val", default="", help="JSONL previo de val para reutilizar reasoning_content.")
    parser.add_argument(
        "--refresh-categories",
        default="",
        help="Categorias separadas por virgula a regenerar mesmo quando presentes no cache de reuso.",
    )
    parser.add_argument(
        "--curate-persona-thoughts",
        action="store_true",
        help="Gera pensamentos curtos e fieis a lore para identidade/lore/multi_turno_lore e 83 pontos.",
    )
    parser.add_argument("--limit", type=int, default=0, help="Se > 0, limita exemplos por split (teste rapido).")
    args = parser.parse_args()
    refresh_cats = {c.strip() for c in args.refresh_categories.split(",") if c.strip()}

    def load_reuse_map(path_str: str) -> dict[str, list[str]]:
        if not path_str:
            return {}
        p = Path(path_str).expanduser()
        if not p.exists():
            return {}
        mapping: dict[str, list[str]] = {}
        for line in p.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            r = json.loads(line)
            thoughts = [
                m["reasoning_content"]
                for m in r.get("messages", [])
                if m.get("role") == "assistant" and isinstance(m.get("reasoning_content"), str)
            ]
            if thoughts:
                mapping[_row_user_key(r)] = thoughts
        return mapping

    reuse_train_map = load_reuse_map(args.reuse_train)
    reuse_val_map = load_reuse_map(args.reuse_val)

    train_in = Path(args.train_in).expanduser()
    val_in = Path(args.val_in).expanduser()
    train_rows = [json.loads(l) for l in train_in.read_text(encoding="utf-8").splitlines() if l.strip()]
    val_rows = [json.loads(l) for l in val_in.read_text(encoding="utf-8").splitlines() if l.strip()]
    if args.limit and args.limit > 0:
        step = max(1, len(train_rows) // args.limit)
        train_rows = [train_rows[i] for i in range(0, len(train_rows), step)][: args.limit]
        val_rows = val_rows[: args.limit]

    def needs_gpu_gen(rows: list[dict[str, Any]], rmap: dict[str, list[str]]) -> bool:
        for row in rows:
            cat = str(row.get("category", ""))
            should_refresh = bool(refresh_cats and cat in refresh_cats)
            cached = None if should_refresh else rmap.get(_row_user_key(row))
            last_u = ""
            asst_i = 0
            for m in row["messages"]:
                if m["role"] == "user":
                    last_u = m["content"]
                elif m["role"] == "assistant":
                    is_83 = "83" in (last_u + " " + m["content"])
                    curated = args.curate_persona_thoughts and (cat in PERSONA_THOUGHT_CATEGORIES or is_83)
                    if not curated and not (cached is not None and asst_i < len(cached)):
                        return True
                    asst_i += 1
        return False

    if needs_gpu_gen(train_rows, reuse_train_map) or needs_gpu_gen(val_rows, reuse_val_map):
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
    else:
        from transformers import AutoTokenizer

        model = None
        t0 = time.perf_counter()
        tokenizer = AutoTokenizer.from_pretrained(args.model)
        load_s = round(time.perf_counter() - t0, 2)
        stop_ids = []
        print(f"Modo cache+curadoria (0 GPU) | tokenizer carregado em {load_s}s", flush=True)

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
        reuse_map=reuse_train_map,
        refresh_categories=refresh_cats,
        curate_persona_thoughts=args.curate_persona_thoughts,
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
        reuse_map=reuse_val_map,
        refresh_categories=refresh_cats,
        curate_persona_thoughts=args.curate_persona_thoughts,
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
        "train_out": portable_path(Path(args.train_out)),
        "val_out": portable_path(Path(args.val_out)),
    }
    sum_p = Path(args.summary_json).expanduser()
    sum_p.parent.mkdir(parents=True, exist_ok=True)
    sum_p.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("=== DATASET THINK SUMMARY ===")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
