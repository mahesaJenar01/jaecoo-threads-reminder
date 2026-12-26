import { config } from "dotenv";

config({ path: ".env.local" });
config({ path: ".env" });

type TelegramResponse = {
  ok: boolean;
  description?: string;
  result?: unknown;
};

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing ${name}. Copy .env.example to .env.local and fill it in.`);
  }
  return value;
}

function resolveAppUrl(): string {
  const explicit = process.env.APP_URL?.trim();
  if (explicit) {
    return explicit.replace(/\/$/, "");
  }

  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) {
    return `https://${production.replace(/\/$/, "")}`;
  }

  throw new Error("Set APP_URL to the public Vercel URL, for example https://your-app.vercel.app");
}

async function callTelegram(method: string, body?: Record<string, unknown>) {
  const token = required("TELEGRAM_BOT_TOKEN");
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });

  const payload = (await response.json()) as TelegramResponse;
  if (!response.ok || !payload.ok) {
    throw new Error(payload.description ?? `${method} failed with HTTP ${response.status}`);
  }

  return payload;
}

async function main() {
  const appUrl = resolveAppUrl();
  const webhookUrl = `${appUrl}/api/telegram`;
  const secret = required("TELEGRAM_WEBHOOK_SECRET");

  if (!/^[A-Za-z0-9_-]{1,256}$/.test(secret)) {
    throw new Error(
      "TELEGRAM_WEBHOOK_SECRET must be 1-256 characters using only A-Z, a-z, 0-9, _ and -.",
    );
  }

  const setResult = await callTelegram("setWebhook", {
    url: webhookUrl,
    secret_token: secret,
    allowed_updates: ["message"],
    drop_pending_updates: true,
  });

  const info = await callTelegram("getWebhookInfo");

  console.log("Telegram webhook registered.");
  console.log(`URL: ${webhookUrl}`);
  console.log("setWebhook:", setResult.result ?? setResult.ok);
  console.log("getWebhookInfo:", JSON.stringify(info.result, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
