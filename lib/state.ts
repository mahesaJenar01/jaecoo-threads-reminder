import { Redis } from "@upstash/redis";
import { getRunningStaleMs } from "@/lib/env";

export type RunStatus = "idle" | "running";

export type BridgeState = {
  paused: boolean;
  status: RunStatus;
  last_done_at: string | null;
  next_run_at: string | null;
  running_since: string | null;
  schedule_token: string | null;
};

const STATE_KEY = "jaecoo:threads:state";
const LOCK_KEY = "jaecoo:threads:lock";

const DEFAULT_STATE: BridgeState = {
  paused: false,
  status: "idle",
  last_done_at: null,
  next_run_at: null,
  running_since: null,
  schedule_token: null,
};

let redisClient: Redis | null = null;

export function getRedis(): Redis {
  if (!redisClient) {
    redisClient = Redis.fromEnv();
  }
  return redisClient;
}

function normalizeState(raw: unknown): BridgeState {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_STATE };
  }

  const value = raw as Partial<BridgeState>;
  return {
    paused: Boolean(value.paused),
    status: value.status === "running" ? "running" : "idle",
    last_done_at: value.last_done_at ?? null,
    next_run_at: value.next_run_at ?? null,
    running_since: value.running_since ?? null,
    schedule_token: value.schedule_token ?? null,
  };
}

export async function getState(): Promise<BridgeState> {
  const raw = await getRedis().get<BridgeState>(STATE_KEY);
  return normalizeState(raw);
}

export async function setState(patch: Partial<BridgeState>): Promise<BridgeState> {
  const current = await getState();
  const next = normalizeState({ ...current, ...patch });
  await getRedis().set(STATE_KEY, next);
  return next;
}

export function isFreshRunning(state: BridgeState, now = Date.now()): boolean {
  if (state.status !== "running" || !state.running_since) {
    return false;
  }

  const started = new Date(state.running_since).getTime();
  if (Number.isNaN(started)) {
    return false;
  }

  return now - started < getRunningStaleMs();
}

export async function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const redis = getRedis();
  const token = crypto.randomUUID();
  const acquired = await redis.set(LOCK_KEY, token, { nx: true, ex: 20 });

  if (acquired !== "OK") {
    throw new Error("Bridge is busy, try again in a few seconds.");
  }

  try {
    return await fn();
  } finally {
    const current = await redis.get<string>(LOCK_KEY);
    if (current === token) {
      await redis.del(LOCK_KEY);
    }
  }
}
