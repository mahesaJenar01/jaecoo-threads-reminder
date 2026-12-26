const DEFAULT_ALLOWED_CHAT_ID = "6001819442";

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optional(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

export function getAllowedChatId(): string {
  return optional("TELEGRAM_ALLOWED_CHAT_ID") ?? DEFAULT_ALLOWED_CHAT_ID;
}

export function getTelegramBotToken(): string {
  return required("TELEGRAM_BOT_TOKEN");
}

export function getTelegramWebhookSecret(): string {
  return required("TELEGRAM_WEBHOOK_SECRET");
}

export function getCallbackSecret(): string {
  return required("CALLBACK_SECRET");
}

export function getGrokWebhookUrl(): string {
  return required("GROK_WEBHOOK_URL");
}

export function getGrokWebhookKey(): string {
  return required("GROK_WEBHOOK_KEY");
}

export function getQstashCurrentSigningKey(): string {
  return required("QSTASH_CURRENT_SIGNING_KEY");
}

export function getQstashNextSigningKey(): string {
  return required("QSTASH_NEXT_SIGNING_KEY");
}

export function getRunningStaleMs(): number {
  const raw = optional("RUNNING_STALE_MINUTES");
  const minutes = raw ? Number(raw) : 20;
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return 20 * 60 * 1000;
  }
  return minutes * 60 * 1000;
}

export function getAppUrl(): string {
  const explicit = optional("APP_URL");
  if (explicit) {
    return explicit.replace(/\/$/, "");
  }

  const production = optional("VERCEL_PROJECT_PRODUCTION_URL");
  if (production) {
    return `https://${production.replace(/\/$/, "")}`;
  }

  const vercel = optional("VERCEL_URL");
  if (vercel) {
    return `https://${vercel.replace(/\/$/, "")}`;
  }

  throw new Error(
    "Missing APP_URL. Set it to the public HTTPS URL of this deployment.",
  );
}

export function getTriggerUrl(): string {
  return `${getAppUrl()}/api/trigger`;
}

export function getDoneUrl(): string {
  return `${getAppUrl()}/api/done`;
}
