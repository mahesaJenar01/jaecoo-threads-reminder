import { Receiver } from "@upstash/qstash";
import { NextResponse } from "next/server";
import {
  getQstashCurrentSigningKey,
  getQstashNextSigningKey,
  getTriggerUrl,
} from "@/lib/env";
import { handleScheduledTrigger } from "@/lib/scheduler";

export const maxDuration = 30;

type TriggerBody = {
  token?: string;
  scheduled_for?: string;
};

export async function POST(request: Request) {
  const signature = request.headers.get("upstash-signature");
  if (!signature) {
    return NextResponse.json({ error: "missing_signature" }, { status: 401 });
  }

  const rawBody = await request.text();

  try {
    const receiver = new Receiver({
      currentSigningKey: getQstashCurrentSigningKey(),
      nextSigningKey: getQstashNextSigningKey(),
      devMode: false,
    });

    await receiver.verify({
      signature,
      body: rawBody,
      url: getTriggerUrl(),
      clockTolerance: 5,
    });
  } catch (error) {
    console.error("QStash signature verification failed", error);
    return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  }

  let body: TriggerBody = {};
  if (rawBody) {
    try {
      body = JSON.parse(rawBody) as TriggerBody;
    } catch {
      return NextResponse.json({ error: "invalid_json" }, { status: 400 });
    }
  }

  try {
    const result = await handleScheduledTrigger(body.token);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("Scheduled trigger failed", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
