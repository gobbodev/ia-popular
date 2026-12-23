"use client";

import { useState, useSyncExternalStore } from "react";
import AdSlot from "../ad-slot";
import type { Pose } from "../mascot";
import { ThemeRoot } from "../palettes";
import { computeOctopusIq } from "../score";
import { useChatStatus } from "../status";
import { useTaxado } from "../taxado";
import css from "./chat.module.css";
import { Composer, ContextUsage } from "./composer";
import {
  getSavedChatsServerSnapshot, getSavedChatsSnapshot, removeSavedChat, subscribeSavedChats, upsertSavedChat,
  type PolvoMessage, type SavedChat,
} from "./history";
import { FollowUps, LogAlert, MessageLog, WinNotice } from "./message-log";
import { SavedChats } from "./saved-chats";
import { Stage } from "./stage";
import { Topbar } from "./topbar";
import { ChatNotice } from "./transport";
import { useTurnstileReady } from "./turnstile";
import { useChatSession } from "./use-chat-session";
import { Paused, QuotaReached, Welcome } from "./welcome";

const LOWEST_IQ = 83;

const saveChat = (chatId: string, messages: PolvoMessage[]) => { upsertSavedChat(getSavedChatsSnapshot(), chatId, messages); };

const tokens = (value?: number) => (typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined);

/** Tokens da ultima resposta: a conversa inteira mais o que o modelo escreveu. */
function usedTokens(messages: PolvoMessage[]) {
  const metrics = messages.findLast(message => message.role === "assistant")?.metadata;
  const prompt = tokens(metrics?.promptTokens);
  const completion = tokens(metrics?.completionTokens);
  return prompt === undefined || completion === undefined ? undefined : prompt + completion;
}

function Session({ mountId, saved, onOpen }: {
  mountId: number;
  saved: SavedChat | null;
  onOpen: (chat: SavedChat | null) => void;
}) {
  const status = useChatStatus();
  const vpnLocked = useTaxado();
  const verified = useTurnstileReady();
  const savedChats = useSyncExternalStore(subscribeSavedChats, getSavedChatsSnapshot, getSavedChatsServerSnapshot);
  const chat = useChatSession({ mountId, saved, enabled: status.enabled, vpnLocked, onSave: saveChat });

  const { messages, pending, busy, thinking } = chat;
  const { enabled, quotaMessage } = status;
  const empty = messages.length === 0 && !pending;
  const used = usedTokens(messages);
  const { score, ratio } = computeOctopusIq(used, vpnLocked);
  const won = !vpnLocked && score === LOWEST_IQ;

  function pose(): Pose {
    if (vpnLocked) return "taxado";
    if (enabled === false) return "dormindo";
    if (pending) return "acordando";
    if (thinking) return "pensando";
    if (busy) return "falando";
    if (empty) return "dormindo";
    return won ? "movimento" : "parado";
  }

  function send(value: string) {
    const text = value.trim();
    if (text && !busy && enabled && !quotaMessage && verified) chat.send(text);
  }

  function open(next: SavedChat | null) {
    chat.saveBeforeLeaving();
    onOpen(next);
  }

  function remove(chatId: string) {
    removeSavedChat(getSavedChatsSnapshot(), chatId);
    if (chatId === chat.savedId) onOpen(null);
  }

  function body() {
    if (empty && enabled === false) return <Paused gpuStatus={status.gpuStatus} />;
    if (empty && quotaMessage) return <QuotaReached message={quotaMessage} />;
    if (empty) return <Welcome choose={send} />;
    return (
      <MessageLog messages={messages} pending={pending} busy={busy} thinking={thinking}>
        {enabled && quotaMessage ? <LogAlert>{quotaMessage}</LogAlert> : enabled && chat.status === "error" ? (
          <LogAlert>
            {chat.error instanceof ChatNotice ? chat.error.message : "A resposta não chegou."}{" "}
            <button type="button" onClick={chat.retry}>Tentar de novo</button>
          </LogAlert>
        ) : null}
        {enabled && status.preview && chat.status === "ready" && !pending && score > LOWEST_IQ ? (
          <FollowUps messages={messages} choose={send} />
        ) : null}
        {won && !busy && enabled ? <WinNotice /> : null}
      </MessageLog>
    );
  }

  return (
    <main className={css.main} data-started={!empty || undefined}>
      <Topbar score={score} ratio={ratio} won={won} canReset={!empty || Boolean(chat.draft)} onReset={() => open(null)}>
        <SavedChats chats={savedChats} activeId={chat.savedId} onSelect={open} onDelete={remove} onNew={() => open(null)} />
      </Topbar>
      <AdSlot page="chat" />
      <Stage pose={pose()} take={`${mountId}-${chat.take}`} onLoad={chat.onSceneLoad}
        label={vpnLocked && busy ? (thinking ? "Pensando" : "Respondendo") : undefined} />
      <section className={css.panel} aria-label="Bate-papo">
        {body()}
        <Composer status={status} draft={chat.draft} busy={busy} waking={Boolean(pending)}
          onDraft={chat.setDraft} onSend={send} onCancel={chat.cancel}>
          <ContextUsage used={used} limit={status.contextWindow} reducedTo={vpnLocked ? status.vpnTokens : undefined} />
        </Composer>
      </section>
    </main>
  );
}

/** Escolhe a conversa aberta. Trocar de conversa monta uma sessao nova. */
export default function Conversation() {
  const [current, setCurrent] = useState<{ mountId: number; saved: SavedChat | null }>({ mountId: 0, saved: null });

  return (
    <ThemeRoot className={css.page}>
      <Session key={current.mountId} mountId={current.mountId} saved={current.saved}
        onOpen={saved => setCurrent(({ mountId }) => ({ mountId: mountId + 1, saved }))} />
    </ThemeRoot>
  );
}
