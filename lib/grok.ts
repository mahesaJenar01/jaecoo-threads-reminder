import { getDoneUrl, getGrokWebhookKey, getGrokWebhookUrl } from "@/lib/env";

export type GrokTriggerReason =
  | "manual_check"
  | "resume"
  | "schedule"
  | "telegram_message";

export type GrokWebhookPayload = {
  source: "jaecoo-threads-reminder";
  action: "check" | "telegram_message";
  reason: GrokTriggerReason;
  text?: string;
  chat_id: string;
  callback_url: string;
  triggered_at: string;
};

export async function callGrokWebhook(payload: GrokWebhookPayload): Promise<void> {
  const response = await fetch(getGrokWebhookUrl(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getGrokWebhookKey()}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `Grok webhook failed (${response.status}): ${body.slice(0, 300) || response.statusText}`,
    );
  }
}

export function buildGrokPayload(
  partial: Omit<GrokWebhookPayload, "source" | "callback_url" | "triggered_at">,
): GrokWebhookPayload {
  return {
    source: "jaecoo-threads-reminder",
    callback_url: getDoneUrl(),
    triggered_at: new Date().toISOString(),
    ...partial,
  };
}
