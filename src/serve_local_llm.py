#!/usr/bin/env python3
"""
Servidor HTTP local compativel com a API OpenAI (`/v1/chat/completions`, SSE streaming)
para testar o adaptador `ia-do-polvo` diretamente com o backend local
na RTX 4070 Ti Super (WSL2), usando zero dependencias extras alem do `.venv-train`.

Na AWS (EC2 `g6.xlarge`), este servidor e substituido diretamente por `vLLM`,
mantendo 100% o mesmo protocolo HTTP/SSE em `LLM_BASE_URL`.
"""

from __future__ import annotations

import argparse
import json
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

from inference_common import load_model_bundle

import torch
from transformers import TextIteratorStreamer


class LocalPolvoEngine:
    def __init__(self, adapter_path: str, model_name: str, max_seq_length: int) -> None:
        self.model_name = model_name
        self.adapter_path = adapter_path
        print(f"[local-llm] Carregando modelo={model_name} adapter={adapter_path}...", flush=True)
        bundle = load_model_bundle(adapter_path=adapter_path, max_seq_length=max_seq_length)
        self.model = bundle.model
        self.tokenizer = bundle.tokenizer
        self._lock = threading.Lock()
        print(f"[local-llm] Modelo pronto em {bundle.load_elapsed_s}s.", flush=True)

    def _build_inputs(self, messages: list[dict[str, str]], enable_thinking: bool) -> tuple[Any, int]:
        prompt_text = self.tokenizer.apply_chat_template(
            messages,
            tokenize=False,
            add_generation_prompt=True,
            enable_thinking=enable_thinking,
        )
        encoded = self.tokenizer([prompt_text], return_tensors="pt").to(self.model.device)
        prompt_tokens = int(encoded["input_ids"].shape[-1])
        return encoded, prompt_tokens

    def stream_chat(
        self,
        messages: list[dict[str, str]],
        max_tokens: int,
        temperature: float,
        top_p: float,
        repetition_penalty: float,
        enable_thinking: bool,
    ):
        with self._lock:
            encoded, prompt_tokens = self._build_inputs(messages, enable_thinking=enable_thinking)
            streamer = TextIteratorStreamer(
                self.tokenizer,
                skip_prompt=True,
                skip_special_tokens=True,
            )

            gen_kwargs: dict[str, Any] = {
                **encoded,
                "streamer": streamer,
                "max_new_tokens": max_tokens,
                "repetition_penalty": repetition_penalty,
                "pad_token_id": self.tokenizer.eos_token_id,
            }
            if temperature > 0:
                gen_kwargs.update({"do_sample": True, "temperature": temperature, "top_p": top_p})
            else:
                gen_kwargs.update({"do_sample": False})

            error_holder: list[BaseException] = []

            def _run_generate() -> None:
                try:
                    with torch.inference_mode():
                        self.model.generate(**gen_kwargs)
                except BaseException as exc:  # noqa: BLE001
                    error_holder.append(exc)
                    streamer.end()

            thread = threading.Thread(target=_run_generate, daemon=True)
            thread.start()

            generated_text_parts: list[str] = []
            for piece in streamer:
                if piece:
                    generated_text_parts.append(piece)
                    yield ("delta", piece, prompt_tokens, 0)

            thread.join()
            if error_holder:
                raise error_holder[0]

            full_text = "".join(generated_text_parts)
            completion_tokens = len(self.tokenizer.encode(full_text, add_special_tokens=False))
            yield ("usage", full_text, prompt_tokens, completion_tokens)


def make_handler(engine: LocalPolvoEngine):
    class OpenAIHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
            print(f"[local-llm] {self.address_string()} - {format % args}", flush=True)

        def _send_json(self, status: int, payload: dict[str, Any]) -> None:
            raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def do_GET(self) -> None:  # noqa: N802
            if self.path in ("/health", "/ready"):
                self._send_json(200, {"ok": True, "model": engine.model_name})
                return
            if self.path == "/v1/models":
                self._send_json(
                    200,
                    {
                        "object": "list",
                        "data": [{"id": engine.model_name, "object": "model", "owned_by": "ia-do-polvo"}],
                    },
                )
                return
            self._send_json(404, {"error": {"message": "Not found"}})

        def do_POST(self) -> None:  # noqa: N802
            if self.path != "/v1/chat/completions":
                self._send_json(404, {"error": {"message": "Not found"}})
                return

            length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(length)
            try:
                body = json.loads(raw_body.decode("utf-8"))
            except json.JSONDecodeError:
                self._send_json(400, {"error": {"message": "Invalid JSON body"}})
                return

            messages = body.get("messages")
            if not isinstance(messages, list) or not messages:
                self._send_json(400, {"error": {"message": "messages must be a non-empty array"}})
                return

            stream = bool(body.get("stream", False))
            max_tokens = max(1, min(int(body.get("max_tokens", 300)), 1024))
            temperature = float(body.get("temperature", 0.7))
            top_p = float(body.get("top_p", 0.9))
            repetition_penalty = float(body.get("repetition_penalty", 1.05))
            chat_kwargs = body.get("chat_template_kwargs") or {}
            enable_thinking = bool(chat_kwargs.get("enable_thinking", False))

            completion_id = f"chatcmpl-{uuid.uuid4().hex[:12]}"
            created = int(time.time())

            if not stream:
                full_text = ""
                prompt_tokens = 0
                completion_tokens = 0
                for kind, data, pt, ct in engine.stream_chat(
                    messages=messages,
                    max_tokens=max_tokens,
                    temperature=temperature,
                    top_p=top_p,
                    repetition_penalty=repetition_penalty,
                    enable_thinking=enable_thinking,
                ):
                    if kind == "usage":
                        full_text = data
                        prompt_tokens = pt
                        completion_tokens = ct

                self._send_json(
                    200,
                    {
                        "id": completion_id,
                        "object": "chat.completion",
                        "created": created,
                        "model": engine.model_name,
                        "choices": [
                            {
                                "index": 0,
                                "message": {"role": "assistant", "content": full_text},
                                "finish_reason": "stop",
                            }
                        ],
                        "usage": {
                            "prompt_tokens": prompt_tokens,
                            "completion_tokens": completion_tokens,
                            "total_tokens": prompt_tokens + completion_tokens,
                        },
                    },
                )
                return

            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Connection", "close")
            self.end_headers()

            try:
                for kind, data, pt, ct in engine.stream_chat(
                    messages=messages,
                    max_tokens=max_tokens,
                    temperature=temperature,
                    top_p=top_p,
                    repetition_penalty=repetition_penalty,
                    enable_thinking=enable_thinking,
                ):
                    if kind == "delta":
                        chunk = {
                            "id": completion_id,
                            "object": "chat.completion.chunk",
                            "created": created,
                            "model": engine.model_name,
                            "choices": [{"index": 0, "delta": {"content": data}, "finish_reason": None}],
                        }
                    else:
                        chunk = {
                            "id": completion_id,
                            "object": "chat.completion.chunk",
                            "created": created,
                            "model": engine.model_name,
                            "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}],
                            "usage": {
                                "prompt_tokens": pt,
                                "completion_tokens": ct,
                                "total_tokens": pt + ct,
                            },
                        }
                    self.wfile.write(f"data: {json.dumps(chunk, ensure_ascii=False)}\n\n".encode("utf-8"))
                    self.wfile.flush()

                self.wfile.write(b"data: [DONE]\n\n")
                self.wfile.flush()
            except BrokenPipeError:
                pass

    return OpenAIHandler


def main() -> None:
    parser = argparse.ArgumentParser(description="Servidor OpenAI-compatible local para IA do Polvo")
    parser.add_argument(
        "--adapter",
        default=str(Path.home() / "ia-do-polvo/runs/bolt-e4b-v1/final_adapter"),
        help="Caminho do adapter LoRA (vazio para modelo base)",
    )
    parser.add_argument("--model-name", default="ia-do-polvo")
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--max-seq-length", type=int, default=2048)
    args = parser.parse_args()

    adapter = args.adapter.strip()
    engine = LocalPolvoEngine(
        adapter_path=adapter,
        model_name=args.model_name,
        max_seq_length=args.max_seq_length,
    )
    server = ThreadingHTTPServer((args.host, args.port), make_handler(engine))
    print(f"[local-llm] Ouvindo em http://{args.host}:{args.port}/v1", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
