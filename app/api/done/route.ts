import { NextResponse } from "next/server";
import { readBearerToken, safeEqual } from "@/lib/crypto";
import { getCallbackSecret } from "@/lib/env";
import { handleDoneCallback } from "@/lib/scheduler";

export const maxDuration = 30;

export async function POST(request: Request) {
  let expectedSecret: string;
  try {
    expectedSecret = getCallbackSecret();
  } catch (error) {
    console.error("Done callback is not configured", error);
    return NextResponse.json({ error: "server_misconfigured" }, { status: 500 });
  }

  const token = readBearerToken(request.headers.get("authorization"));
  if (!safeEqual(token, expectedSecret)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const result = await handleDoneCallback();

    return NextResponse.json({
      ok: true,
      scheduled: result.scheduled,
      next_run_at: result.next_run_at,
    });
  } catch (error) {
    console.error("Done callback failed", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
