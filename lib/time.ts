export const JAKARTA_TZ = "Asia/Jakarta";
export const OPERATIONAL_START_HOUR = 5;
export const CHECK_INTERVAL_MS = 5 * 60 * 1000;

export type JakartaClock = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

export function getJakartaClock(date: Date = new Date()): JakartaClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: JAKARTA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const read = (type: Intl.DateTimeFormatPartTypes): number => {
    const value = parts.find((part) => part.type === type)?.value;
    return Number(value);
  };

  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour"),
    minute: read("minute"),
    second: read("second"),
  };
}

/** Operational window is 05:00 inclusive through 23:59 WIB. Midnight starts the off-hours window. */
export function isOperationalHours(date: Date = new Date()): boolean {
  return getJakartaClock(date).hour >= OPERATIONAL_START_HOUR;
}

/** Asia/Jakarta is UTC+7 year-round. */
export function jakartaLocalToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second = 0,
): Date {
  return new Date(Date.UTC(year, month - 1, day, hour - 7, minute, second));
}

export function nextFiveAmJakarta(from: Date = new Date()): Date {
  const clock = getJakartaClock(from);
  const todayFive = jakartaLocalToUtc(clock.year, clock.month, clock.day, 5, 0, 0);

  if (from.getTime() < todayFive.getTime()) {
    return todayFive;
  }

  const tomorrowAnchor = new Date(
    jakartaLocalToUtc(clock.year, clock.month, clock.day, 12, 0, 0).getTime() +
      24 * 60 * 60 * 1000,
  );
  const tomorrow = getJakartaClock(tomorrowAnchor);
  return jakartaLocalToUtc(tomorrow.year, tomorrow.month, tomorrow.day, 5, 0, 0);
}

export type NextRunPlan =
  | { kind: "delay"; at: Date; delaySeconds: number }
  | { kind: "at"; at: Date };

export function planNextRun(from: Date = new Date()): NextRunPlan {
  const candidate = new Date(from.getTime() + CHECK_INTERVAL_MS);

  if (isOperationalHours(candidate)) {
    return { kind: "delay", at: candidate, delaySeconds: 300 };
  }

  return { kind: "at", at: nextFiveAmJakarta(candidate) };
}

export function formatWib(iso: string | null | undefined): string {
  if (!iso) {
    return "belum ada";
  }

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "tidak valid";
  }

  const formatted = new Intl.DateTimeFormat("id-ID", {
    timeZone: JAKARTA_TZ,
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(date);

  return `${formatted} WIB`;
}

export function toUnixSeconds(date: Date): number {
  return Math.floor(date.getTime() / 1000);
}
