/**
 * Arquivo gerado automaticamente por `scripts/generate-api.mjs`.
 * Nao edite manualmente — rode `bun run api:generate`.
 */
export interface paths {
    "/v1/ads": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** GET /v1/ads */
        get: {
            parameters: {
                query: {
                    page: string;
                    device?: "desktop" | "mobile";
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Successful response */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            adUnitId: string | null;
                            campaign: {
                                altText: string;
                                clickPath: string;
                                id: number;
                                imageUrl: string;
                                sponsorName: string;
                            } | null;
                            enabled: boolean;
                            /** @enum {string} */
                            provider: "direct" | "adsense" | "carbon" | "off";
                            slotKey: string;
                        };
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/ads/{id}/click": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** GET /v1/ads/:id/click */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Successful response */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": string;
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/ads/{id}/impression": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** POST /v1/ads/:id/impression */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Successful response */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            recorded: boolean;
                        };
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/chat/stream": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** POST /v1/chat/stream */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        id?: string;
                        messages: ({
                            content: string;
                            /** @enum {string} */
                            role: "user";
                        } | {
                            content: string;
                            /** @enum {string} */
                            role: "assistant";
                        })[];
                    };
                };
            };
            responses: {
                /** @description Successful response */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/event-stream": string;
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/gpu/status/stream": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** GET /v1/gpu/status/stream */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Successful response */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/event-stream": string;
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/gpu/wake": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** POST /v1/gpu/wake */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Successful response */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            chatEnabled: boolean;
                            /** @enum {string} */
                            gpuStatus: "idle" | "starting" | "ready" | "stopping" | "error";
                            message: string;
                        };
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** GET /v1/status */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Successful response */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            activeModelVersion: string;
                            canWake: boolean;
                            chatEnabled: boolean;
                            contextWindowTokens: number;
                            /** @enum {string} */
                            gpuStatus: "idle" | "starting" | "ready" | "stopping" | "error";
                            limits: {
                                maxMessageChars: number;
                                maxRequestsPerMinute: number;
                                maxTurns: number;
                                messagesPerDay: number;
                                tokensPer8Hours: number;
                                tokensPerHour: number;
                                vpnTokensPer8Hours: number;
                            };
                            modelVersion: string;
                            quotaExceeded: boolean;
                            quotaMessage: string | null;
                            restingMessage: string;
                            turnstileRequired: boolean;
                            vpnDetected: boolean;
                        };
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        ErrorResponse: {
            /** @description Código estável em MAIÚSCULAS que o cliente compara; ausente em 5xx sanitizado */
            code?: string;
            /** @description Presente em 5xx; cite ao suporte */
            correlationId?: string;
            data: null;
            /** @description Dados estruturados do erro (ex.: retryAfterMs) */
            details?: {
                [key: string]: unknown;
            };
            message: string;
            /** @description Status HTTP (4xx/5xx) */
            status: number;
            validationErrors?: {
                [key: string]: {
                    errors: string[];
                };
            };
        };
        PolvoRuntimeConfig: {
            activeGpuInstanceId: string | null;
            activeGpuManaged: boolean;
            activeGpuPrivateIp: string | null;
            activeModelVersion: string;
            adsMode: "direct" | "adsense" | "carbon" | "off";
            chatEnabled: boolean;
            gpuStatus: "idle" | "starting" | "ready" | "stopping" | "error";
            manualPause: boolean;
            restingMessage: string;
        };
        WakeGpuResult: {
            chatEnabled: boolean;
            gpuStatus: "idle" | "starting" | "ready" | "stopping" | "error";
            message: string;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export type operations = Record<string, never>;
