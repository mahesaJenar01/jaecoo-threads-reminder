import {
  isOperationalHours,
  jakartaLocalToUtc,
  nextFiveAmJakarta,
  planNextRun,
} from "../lib/time";

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

const at = (isoLocal: string) => {
  const [date, time] = isoLocal.split(" ");
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return jakartaLocalToUtc(year, month, day, hour, minute, 0);
};

assert(isOperationalHours(at("2026-12-26 05:00")), "05:00 should be operational");
assert(isOperationalHours(at("2026-12-26 23:59")), "23:59 should be operational");
assert(!isOperationalHours(at("2026-12-26 00:00")), "00:00 should be off hours");
assert(!isOperationalHours(at("2026-12-26 04:59")), "04:59 should be off hours");

const afterEvening = planNextRun(at("2026-12-26 23:56"));
assert(afterEvening.kind === "at", "23:56 + 5m should jump to 05:00");
assert(
  afterEvening.at.getTime() === at("2026-12-27 05:00").getTime(),
  "23:56 should schedule next day 05:00",
);

const lateNight = planNextRun(at("2026-12-26 04:50"));
assert(lateNight.kind === "at", "04:50 + 5m is still before 05:00");
assert(
  lateNight.at.getTime() === at("2026-12-26 05:00").getTime(),
  "04:50 should schedule 05:00 the same morning",
);

const morning = planNextRun(at("2026-12-26 05:00"));
assert(morning.kind === "delay", "05:00 + 5m stays in operational hours");

const beforeOpen = nextFiveAmJakarta(at("2026-12-26 04:00"));
assert(
  beforeOpen.getTime() === at("2026-12-26 05:00").getTime(),
  "04:00 next 05:00 is the same day",
);

console.log("time helpers ok");
