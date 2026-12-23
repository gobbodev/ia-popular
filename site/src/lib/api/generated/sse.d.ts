/**
 * Arquivo gerado automaticamente por `scripts/generate-api.mjs` a partir de `x-sse-events`
 * no contrato OpenAPI publico. Nao edite manualmente.
 */

export interface SseEventsByPath {
  "/v1/chat/stream": {
    post: {
      message: ({
        type: "start";
      }) | ({
        id: string;
        type: "reasoning-start";
      }) | ({
        delta: string;
        id: string;
        type: "reasoning-delta";
      }) | ({
        id: string;
        type: "reasoning-end";
      }) | ({
        id: string;
        type: "text-start";
      }) | ({
        delta: string;
        id: string;
        type: "text-delta";
      }) | ({
        id: string;
        type: "text-end";
      }) | ({
        messageMetadata: {
          completionTokens?: number;
          promptTokens?: number;
          tokensPerSecond?: number;
          totalMs?: number;
          ttftMs?: number;
        };
        type: "message-metadata";
      }) | ({
        finishReason: string;
        type: "finish";
      }) | ({
        errorText: string;
        type: "error";
      }) | ({
        data: ({
          ahead: number;
          state: "waiting";
        }) | ({
          state: "started";
        }) | ({
          state: "expired";
        });
        transient: true;
        type: "data-queue";
      });
    };
  };
  "/v1/gpu/status/stream": {
    get: {
      message: {
        status: "idle" | "starting" | "ready" | "stopping" | "error";
      };
    };
  };
}

export type SsePath = keyof SseEventsByPath;

export type SseMethodForPath<P extends SsePath> = keyof SseEventsByPath[P];

export type SseEventMap<
  P extends SsePath,
  M extends SseMethodForPath<P>,
> = SseEventsByPath[P][M];
