// Asia/Kolkata (IST) wall-clock helpers.
//
// Every attendance date, shift boundary and grace-cutoff comparison in the
// platform is expressed in Indian Standard Time (UTC+05:30, no DST). These
// helpers derive IST wall-clock values from a given instant without ever
// relying on the server's local timezone.

const IST_TZ = "Asia/Kolkata";

// Standard General shift (minutes since midnight IST).
export const SHIFT_START_MINUTES = 9 * 60 + 30; // 09:30
export const GRACE_CUTOFF_MINUTES = 9 * 60 + 45; // 09:45
export const SHIFT_END_MINUTES = 18 * 60 + 30; // 18:30
export const STANDARD_WORK_MINUTES = 540; // 9 hours
export const HALF_DAY_MAX_MINUTES = 240; // < 4 hours => Half Day

export interface IstParts {
  date: string; // YYYY-MM-DD
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
}

const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: IST_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export function istParts(d: Date = new Date()): IstParts {
  const parts = formatter.formatToParts(d);
  const get = (type: string): number => {
    const found = parts.find((p) => p.type === type);
    if (!found) return 0;
    return Number(found.value);
  };
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const hour = get("hour") % 24;
  const minute = get("minute");
  const second = get("second");
  return {
    date: `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    year,
    month,
    day,
    hour,
    minute,
    second,
  };
}

// Today's date in IST as YYYY-MM-DD.
export function istToday(): string {
  return istParts().date;
}

// Current month in IST as YYYY-MM.
export function istMonth(): string {
  return istParts().date.slice(0, 7);
}

// Current minutes-since-midnight in IST.
export function istMinutesNow(): number {
  const p = istParts();
  return p.hour * 60 + p.minute;
}

// Date (YYYY-MM-DD) in IST for a given instant.
export function istDateOf(d: Date): string {
  return istParts(d).date;
}

// Whether the current IST time is past the grace cutoff (=> Late).
export function isAfterGraceCutoff(): boolean {
  return istMinutesNow() > GRACE_CUTOFF_MINUTES;
}

// Parse an "HH:MM" string into minutes-since-midnight. Returns null on bad input.
export function parseTimeToMinutes(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  const m = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

// Difference in minutes between two clock times within the same shift day.
// Handles an overnight (clockOut < clockIn) rollover by adding 24h.
export function workMinutesBetween(clockIn: string, clockOut: string): number {
  const a = parseTimeToMinutes(clockIn);
  const b = parseTimeToMinutes(clockOut);
  if (a === null || b === null) return 0;
  let diff = b - a;
  if (diff < 0) diff += 24 * 60;
  return diff;
}

// Format a Date into "HH:MM" IST 24h (used for display helpers elsewhere).
export function istTimeString(d: Date): string {
  const p = istParts(d);
  return `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
}
