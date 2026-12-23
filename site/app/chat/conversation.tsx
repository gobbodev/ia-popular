"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import AdSlot from "../ad-slot";
import type { Pose } from "../mascot";
import { ThemeRoot } from "../palettes";
import { computeOctopusIq } from "../score";
import { applyWakeStatus, refreshStatus, reportQuota, useChatStatus, type GpuStatus } from "../status";
import { useTaxado } from "../taxado";
import css from "./chat.module.css";
import { Composer, ContextUsage } from "./composer";
import {
  getSavedChatsServerSnapshot, getSavedChatsSnapshot, removeSavedChat, subscribeSavedChats, upsertSavedChat,
  type PolvoMessage, type SavedChat,
} from "./history";
import { FollowUps, LogAlert, MessageLog, QueuePlace, WinNotice } from "./message-log";
import { SavedChats } from "./saved-chats";
import { Stage } from "./stage";
import { Topbar } from "./topbar";
import {
  ensureTurnstileForWake,
  getTurnstileToken,
  markTurnstileVerified,
  requireTurnstileReverify,
  useTurnstileReady,
  useWakeTurnstileReady,
} from "./turnstile";
import { useChatSession } from "./use-chat-session";
import { Paused, QuotaReached, Welcome } from "./welcome";

const LOWEST_IQ = 83;

const saveChat = (chatId: string, messages: PolvoMessage[]) => { upsertSavedChat(getSavedChatsSnapshot(), chatId, messages); };

const tokens = (value?: number) => (typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined);

/** Durante o streaming, vale a última contagem completa desta conversa. */
function usedTokens(messages: PolvoMessage[]) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const { role, metadata } = messages[i];
    if (role !== "assistant" || !metadata) continue;
    const prompt = tokens(metadata.promptTokens);
    const completion = tokens(metadata.completionTokens);
    if (prompt !== undefined && completion !== undefined) return prompt + completion;
  }
  return undefined;
}

function Session({ mountId, saved, onOpen }: {
  mountId: number;
  saved: SavedChat | null;
  onOpen: (chat: SavedChat | null) => void;
}) {
  const status = useChatStatus();
  const vpnLocked = useTaxado();
  const verified = useTurnstileReady();
  const wakeVerified = useWakeTurnstileReady();
  const [wakingGpu, setWakingGpu] = useState(false);
  const [wakeError, setWakeError] = useState<string | null>(null);
  const savedChats = useSyncExternalStore(subscribeSavedChats, getSavedChatsSnapshot, getSavedChatsServerSnapshot);
  const chat = useChatSession({ mountId, saved, enabled: status.enabled, vpnLocked, onSave: saveChat });

  const { messages, pending, busy, thinking } = chat;
  const { enabled, quotaMessage, gpuStatus, canWake } = status;
  const empty = messages.length === 0 && !pending;
  const used = usedTokens(messages);
  const { score, ratio } = computeOctopusIq(used, vpnLocked);
  const won = !vpnLocked && score === LOWEST_IQ;

  const canOfferWake =
    enabled === false &&
    canWake &&
    !vpnLocked &&
    !quotaMessage &&
    (gpuStatus === "idle" || gpuStatus === "error");

  useEffect(() => {
    if (canOfferWake) ensureTurnstileForWake();
  }, [canOfferWake]);

  const activeWakeError = enabled === true || gpuStatus === "starting" ? null : wakeError;

  async function handleWakeGpu() {
    if (wakingGpu || !canOfferWake || !wakeVerified) return;
    setWakingGpu(true);
    setWakeError(null);
    try {
      const headers: Record<string, string> = {};
      const token = getTurnstileToken();
      if (token) headers["X-Turnstile-Token"] = token;

      const response = await fetch("/api/wake", {
        method: "POST",
        headers,
        cache: "no-store",
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const code = typeof data.code === "string" ? data.code : "";
        const msg = typeof data.message === "string" ? data.message : "Não foi possível acordar o Polvo agora.";
        if (code === "CAPTCHA_MISSING" || code === "CAPTCHA_FAILED") {
          requireTurnstileReverify();
          setWakeError("Verificação anti-bot expirou. Tente novamente.");
          return;
        }
        if (code === "QUOTA_EXCEEDED") {
          reportQuota(msg);
          return;
        }
        setWakeError(msg);
        void refreshStatus();
        return;
      }

      markTurnstileVerified();
      const nextStatus: GpuStatus =
        data.gpuStatus === "ready" ||
        data.gpuStatus === "starting" ||
        data.gpuStatus === "stopping" ||
        data.gpuStatus === "idle" ||
        data.gpuStatus === "error"
          ? data.gpuStatus
          : "starting";
      applyWakeStatus(nextStatus, data.chatEnabled === true);
    } catch {
      setWakeError("Falha de rede ao tentar acordar o Polvo. Tente novamente.");
    } finally {
      setWakingGpu(false);
    }
  }

  function pose(): Pose {
    if (vpnLocked) return "taxado";
    if (!enabled || gpuStatus === "starting") return "dormindo";
    if (chat.waking && gpuStatus === "ready") return "acordando";
    if (thinking) return "pensando";
    if (busy) return "falando";
    if (empty && !chat.awake) return "dormindo";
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

  function pausedBanner() {
    if (enabled !== false) return null;
    if (gpuStatus === "starting") {
      return <LogAlert>Acordando o Polvo… Leva cerca de 1 a 2 minutos e o chat libera sozinho.</LogAlert>;
    }
    if (gpuStatus === "stopping") {
      return <LogAlert>O Polvo acabou de deitar. Aguarde um instante antes de acordá-lo novamente.</LogAlert>;
    }
    if (canOfferWake) {
      return (
        <LogAlert>
          {activeWakeError ?? "O Polvo tirou uma soneca."}{" "}
          <button type="button" disabled={wakingGpu || !wakeVerified} onClick={() => void handleWakeGpu()}>
            {wakingGpu ? "Acordando…" : "Acordar o Polvo"}
          </button>
        </LogAlert>
      );
    }
    return <LogAlert>{status.restingMessage ?? "O chat está em pausa no momento."}</LogAlert>;
  }

  function body() {
    if (empty && enabled === false) {
      return (
        <Paused
          gpuStatus={gpuStatus}
          restingMessage={status.restingMessage}
          canWake={canOfferWake}
          waking={wakingGpu}
          wakeReady={wakeVerified}
          wakeError={activeWakeError}
          onWake={() => void handleWakeGpu()}
        />
      );
    }
    if (empty && quotaMessage) return <QuotaReached message={quotaMessage} />;
    if (empty) return <Welcome notice={chat.notice} choose={send} />;
    return (
      <MessageLog messages={messages} pending={pending} busy={busy} thinking={thinking}>
        {chat.ahead !== null ? <QueuePlace ahead={chat.ahead} /> : null}
        {pausedBanner()}
        {enabled && quotaMessage ? <LogAlert>{quotaMessage}</LogAlert> : enabled && chat.failure ? (
          <LogAlert>
            {chat.failure}{" "}
            <button type="button" onClick={chat.retry}>Tentar de novo</button>
          </LogAlert>
        ) : enabled && chat.notice ? <LogAlert>{chat.notice}</LogAlert> : null}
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
        label={chat.ahead !== null ? "Na fila" : vpnLocked && busy ? (thinking ? "Pensando" : "Respondendo") : undefined} />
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
