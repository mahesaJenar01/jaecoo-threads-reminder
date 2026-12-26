import { NextResponse } from "next/server";
import { safeEqual } from "@/lib/crypto";
import { getAllowedChatId, getTelegramWebhookSecret } from "@/lib/env";
import {
  formatStatusMessage,
  forwardTelegramText,
  notifyTelegramSafe,
  scheduleAtFiveAm,
  startCheckCycle,
} from "@/lib/scheduler";
import { getState, setState } from "@/lib/state";
import { parseCommand, sendTelegramMessage } from "@/lib/telegram";
import { formatWib, isOperationalHours } from "@/lib/time";

export const maxDuration = 30;

type TelegramUpdate = {
  message?: {
    text?: string;
    chat?: { id?: number | string };
  };
};

const HELP_TEXT = [
  "Perintah Jaecoo Threads Reminder:",
  "/check — mulai 1 siklus cek Threads sekarang",
  "/pause — jeda penjadwalan otomatis",
  "/resume — aktifkan lagi penjadwalan otomatis",
  "/status — lihat status saat ini",
  "Pesan teks lain diteruskan ke Jaecoo Threads Assistant.",
].join("\n");

function unauthorized() {
  return NextResponse.json({ error: "unauthorized" }, { status: 401 });
}

export async function POST(request: Request) {
  let expectedSecret: string;
  try {
    expectedSecret = getTelegramWebhookSecret();
  } catch (error) {
    console.error("Telegram webhook is not configured", error);
    return NextResponse.json({ error: "server_misconfigured" }, { status: 500 });
  }

  const secret = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!safeEqual(secret, expectedSecret)) {
    return unauthorized();
  }

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const chatId = update.message?.chat?.id;
  const text = update.message?.text?.trim();

  if (chatId === undefined || !text) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  if (String(chatId) !== getAllowedChatId()) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    const parsed = parseCommand(text);

    if (!parsed) {
      await forwardTelegramText(text);
      await sendTelegramMessage("Pesan diteruskan ke Jaecoo Threads Assistant.");
      return NextResponse.json({ ok: true });
    }

    switch (parsed.command) {
      case "start":
      case "help": {
        await sendTelegramMessage(HELP_TEXT);
        break;
      }
      case "check": {
        const result = await startCheckCycle("manual_check");
        await sendTelegramMessage(result.message);
        break;
      }
      case "pause": {
        await setState({
          paused: true,
          next_run_at: null,
          schedule_token: null,
        });
        await sendTelegramMessage(
          "Penjadwalan otomatis dijeda. Siklus yang sedang berjalan tetap diselesaikan, lalu tidak dijadwalkan lagi.",
        );
        break;
      }
      case "resume": {
        await setState({ paused: false });

        if (isOperationalHours()) {
          const result = await startCheckCycle("resume");
          await sendTelegramMessage(
            result.started
              ? "Penjadwalan otomatis aktif lagi. Siklus cek Threads dimulai sekarang."
              : `Penjadwalan otomatis aktif lagi. ${result.message}`,
          );
        } else {
          const state = await scheduleAtFiveAm();
          await sendTelegramMessage(
            `Penjadwalan otomatis aktif lagi. Di luar jam operasional, cek berikutnya: ${formatWib(state.next_run_at)}.`,
          );
        }
        break;
      }
      case "status": {
        const state = await getState();
        await sendTelegramMessage(formatStatusMessage(state));
        break;
      }
      default: {
        await sendTelegramMessage(`Perintah tidak dikenal.\n\n${HELP_TEXT}`);
      }
    }
  } catch (error) {
    console.error("Telegram webhook failed", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    await notifyTelegramSafe(`Gagal memproses pesan: ${message}`);
    return NextResponse.json({ error: "handler_failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
