import type { UIMessage } from "ai";

export const MAX_SAVED_CHATS = 13;
const CHATS_STORAGE_KEY = "polvo:chats:v1";
const VPN_LOCK_STORAGE_KEY = "polvo:vpn-taxado:v1";
const EMPTY_CHATS: SavedChat[] = [];
const chatListeners = new Set<() => void>();
let cachedRaw: string | null | undefined = undefined;
let cachedList: SavedChat[] = EMPTY_CHATS;

function notifyChatListeners(): void {
  cachedRaw = undefined;
  for (const listener of chatListeners) listener();
}

export function subscribeSavedChats(listener: () => void): () => void {
  chatListeners.add(listener);
  const onStorage = (ev: StorageEvent) => {
    if (!ev.key || ev.key === CHATS_STORAGE_KEY) notifyChatListeners();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    chatListeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

export function getSavedChatsServerSnapshot(): SavedChat[] {
  return EMPTY_CHATS;
}

export function getSavedChatsSnapshot(): SavedChat[] {
  if (typeof window === "undefined") return EMPTY_CHATS;
  try {
    const raw = window.localStorage.getItem(CHATS_STORAGE_KEY);
    if (raw === cachedRaw) return cachedList;
    cachedRaw = raw;
    if (!raw) {
      cachedList = EMPTY_CHATS;
      return cachedList;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cachedList = EMPTY_CHATS;
      return cachedList;
    }
    cachedList = parsed
      .filter(
        (item): item is SavedChat =>
          Boolean(item) &&
          typeof item.id === "string" &&
          typeof item.title === "string" &&
          typeof item.updatedAt === "number" &&
          Array.isArray(item.messages),
      )
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_SAVED_CHATS);
    return cachedList;
  } catch {
    cachedList = EMPTY_CHATS;
    return cachedList;
  }
}

export type ChatMetrics = {
  promptTokens?: number;
  completionTokens?: number;
  tokensPerSecond?: number;
  ttftMs?: number;
};

export type PolvoMessage = UIMessage<ChatMetrics>;

export interface SavedChat {
  id: string;
  title: string;
  updatedAt: number;
  messages: PolvoMessage[];
}

function extractPlainText(message: PolvoMessage): string {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("")
    .trim();
}

export function deriveChatTitle(messages: PolvoMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user");
  const raw = firstUser ? extractPlainText(firstUser) : "";
  if (!raw) return "Nova conversa";
  return raw.length > 48 ? `${raw.slice(0, 48).trimEnd()}…` : raw;
}

export function loadSavedChats(): SavedChat[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CHATS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedChat =>
          Boolean(item) &&
          typeof item.id === "string" &&
          typeof item.title === "string" &&
          typeof item.updatedAt === "number" &&
          Array.isArray(item.messages),
      )
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_SAVED_CHATS);
  } catch {
    return [];
  }
}

export function persistSavedChats(chats: SavedChat[]): SavedChat[] {
  const trimmed = [...chats]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_SAVED_CHATS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Se o localStorage estiver cheio, tenta descartar o chat mais antigo.
      try {
        window.localStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(trimmed.slice(0, 6)));
      } catch {
        // Ignora erro de quota
      }
    }
    notifyChatListeners();
  }
  return trimmed;
}

export function upsertSavedChat(
  current: SavedChat[],
  chatId: string,
  messages: PolvoMessage[],
): SavedChat[] {
  if (messages.length === 0) return current;
  const entry: SavedChat = {
    id: chatId,
    title: deriveChatTitle(messages),
    updatedAt: Date.now(),
    messages,
  };
  const without = current.filter((c) => c.id !== chatId);
  return persistSavedChats([entry, ...without]);
}

export function removeSavedChat(current: SavedChat[], chatId: string): SavedChat[] {
  return persistSavedChats(current.filter((c) => c.id !== chatId));
}

export function createChatId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `chat-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `chat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function readVpnTaxadoLock(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(VPN_LOCK_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function persistVpnTaxadoLock(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VPN_LOCK_STORAGE_KEY, "1");
  } catch {
    // ignore
  }
}
