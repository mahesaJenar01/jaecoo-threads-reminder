import { Client } from "@upstash/qstash";
import { getAllowedChatId, getTriggerUrl } from "@/lib/env";
import { buildGrokPayload, callGrokWebhook, type GrokTriggerReason } from "@/lib/grok";
import {
  getState,
  isFreshRunning,
  setState,
  withLock,
  type BridgeState,
} from "@/lib/state";
import { sendTelegramMessage } from "@/lib/telegram";
import {
  formatWib,
  isOperationalHours,
  nextFiveAmJakarta,
  planNextRun,
  toUnixSeconds,
} from "@/lib/time";

let qstashClient: Client | null = null;

function getQstash(): Client {
  if (!qstashClient) {
    qstashClient = Client.fromEnv();
  }
  return qstashClient;
}

export async function scheduleNextRun(from: Date = new Date()): Promise<BridgeState> {
  const plan = planNextRun(from);
  const token = crypto.randomUUID();
  const triggerUrl = getTriggerUrl();

  if (plan.kind === "delay") {
    await getQstash().publishJSON({
      url: triggerUrl,
      body: { token, scheduled_for: plan.at.toISOString() },
      delay: plan.delaySeconds,
      retries: 3,
    });
  } else {
    await getQstash().publishJSON({
      url: triggerUrl,
      body: { token, scheduled_for: plan.at.toISOString() },
      notBefore: toUnixSeconds(plan.at),
      retries: 3,
    });
  }

  return setState({
    next_run_at: plan.at.toISOString(),
    schedule_token: token,
  });
}

export async function scheduleAtFiveAm(from: Date = new Date()): Promise<BridgeState> {
  const at = nextFiveAmJakarta(from);
  const token = crypto.randomUUID();

  await getQstash().publishJSON({
    url: getTriggerUrl(),
    body: { token, scheduled_for: at.toISOString() },
    notBefore: toUnixSeconds(at),
    retries: 3,
  });

  return setState({
    next_run_at: at.toISOString(),
    schedule_token: token,
  });
}

export async function startCheckCycle(
  reason: GrokTriggerReason,
  text?: string,
): Promise<{ started: boolean; message: string }> {
  return withLock(async () => {
    const state = await getState();

    if (isFreshRunning(state)) {
      return {
        started: false,
        message: "Siklus cek Threads masih berjalan. Tunggu sampai selesai.",
      };
    }

    await setState({
      status: "running",
      running_since: new Date().toISOString(),
      next_run_at: null,
      schedule_token: null,
    });

    try {
      await callGrokWebhook(
        buildGrokPayload({
          action: "check",
          reason,
          text,
          chat_id: getAllowedChatId(),
        }),
      );
    } catch (error) {
      await setState({
        status: "idle",
        running_since: null,
      });
      throw error;
    }

    return {
      started: true,
      message: "Siklus cek Threads dimulai.",
    };
  });
}

export async function forwardTelegramText(text: string): Promise<void> {
  await callGrokWebhook(
    buildGrokPayload({
      action: "telegram_message",
      reason: "telegram_message",
      text,
      chat_id: getAllowedChatId(),
    }),
  );
}

export async function handleDoneCallback(): Promise<{
  scheduled: boolean;
  next_run_at: string | null;
}> {
  return withLock(async () => {
    const now = new Date();
    const current = await getState();
    const pending =
      current.next_run_at && new Date(current.next_run_at).getTime() > now.getTime();

    if (current.status === "idle" && pending) {
      return { scheduled: true, next_run_at: current.next_run_at };
    }

    await setState({
      status: "idle",
      last_done_at: now.toISOString(),
      running_since: null,
    });

    const state = await getState();
    if (state.paused) {
      await setState({ next_run_at: null, schedule_token: null });
      return { scheduled: false, next_run_at: null };
    }

    const next = await scheduleNextRun(now);
    return { scheduled: true, next_run_at: next.next_run_at };
  });
}

export async function handleScheduledTrigger(token: string | undefined): Promise<{
  action: "started" | "skipped" | "rescheduled";
  detail: string;
}> {
  const state = await getState();

  if (token && state.schedule_token && token !== state.schedule_token) {
    return { action: "skipped", detail: "stale_schedule" };
  }

  if (state.paused) {
    return { action: "skipped", detail: "paused" };
  }

  const now = new Date();
  if (!isOperationalHours(now)) {
    const upcoming = state.next_run_at ? new Date(state.next_run_at) : null;
    const alreadyQueued =
      upcoming &&
      !Number.isNaN(upcoming.getTime()) &&
      upcoming.getTime() > now.getTime() + 30_000;

    if (!alreadyQueued) {
      await scheduleAtFiveAm(now);
    }

    return { action: "rescheduled", detail: "outside_operational_hours" };
  }

  const result = await startCheckCycle("schedule");
  if (!result.started) {
    return { action: "skipped", detail: "already_running" };
  }

  return { action: "started", detail: "ok" };
}

export function formatStatusMessage(state: BridgeState): string {
  const mode = state.paused ? "dijeda" : "aktif";
  const run = isFreshRunning(state) ? "running" : "idle";

  return [
    "Status Jaecoo Threads Reminder",
    `Penjadwalan: ${mode}`,
    `Siklus: ${run}`,
    `Selesai terakhir: ${formatWib(state.last_done_at)}`,
    `Jadwal berikutnya: ${state.paused ? "tidak dijadwalkan (dijeda)" : formatWib(state.next_run_at)}`,
    `Jam operasional: 05:00–24:00 WIB`,
  ].join("\n");
}

export async function notifyTelegramSafe(text: string): Promise<void> {
  try {
    await sendTelegramMessage(text);
  } catch (error) {
    console.error("Failed to notify Telegram", error);
  }
}
