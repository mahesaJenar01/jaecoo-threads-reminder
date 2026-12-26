import { getAllowedChatId, getTelegramBotToken } from "@/lib/env";

type TelegramApiResponse = {
  ok: boolean;
  description?: string;
};

export async function sendTelegramMessage(text: string): Promise<void> {
  const token = getTelegramBotToken();
  const chatId = getAllowedChatId();

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
    }),
  });

  const payload = (await response.json()) as TelegramApiResponse;
  if (!response.ok || !payload.ok) {
    throw new Error(payload.description ?? `Telegram sendMessage failed (${response.status})`);
  }
}

export function parseCommand(text: string): { command: string; args: string } | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith("/")) {
    return null;
  }

  const [rawCommand, ...rest] = trimmed.split(/\s+/);
  const command = rawCommand.slice(1).split("@")[0]?.toLowerCase() ?? "";
  return { command, args: rest.join(" ").trim() };
}
