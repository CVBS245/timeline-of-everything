// Time is stored as a decimal "astronomical" year:
//   2024.5 = mid-2024, 1 = 1 CE, 0 = 1 BCE, -43 = 44 BCE, -300000 = ~300,000 years ago.
// Calendar maths uses the proleptic Gregorian calendar.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const CUM = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];

const nowDate = new Date();
export const NOW = ymd(nowDate.getFullYear(), nowDate.getMonth() + 1, nowDate.getDate());

/** Earliest point the timeline scrolls to (~7.5 million years ago). */
export const MIN_T = -7_500_000;
export const MAX_T = NOW + 5;


export function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}
export function daysInYear(y: number): number {
  return isLeap(y) ? 366 : 365;
}
export function daysInMonth(y: number, m: number): number {
  return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}
function dayOfYear(y: number, m: number, d: number): number {
  return CUM[m - 1] + d + (m > 2 && isLeap(y) ? 1 : 0);
}

/** Calendar date (astronomical year) -> decimal year at the start of that day. */
export function ymd(y: number, m = 1, d = 1): number {
  return y + (dayOfYear(y, m, d) - 1) / daysInYear(y);
}

export interface YMD { y: number; m: number; d: number }

/** Decimal year -> calendar date containing that instant. */
export function toYMD(t: number): YMD {
  const y = Math.floor(t);
  const n = daysInYear(y);
  let doy = Math.min(n, Math.floor((t - y) * n + 1e-7) + 1);
  let m = 1;
  while (m < 12 && doy > daysInMonth(y, m)) {
    doy -= daysInMonth(y, m);
    m++;
  }
  return { y, m, d: doy };
}

// ---- helpers used by the data files ----
/** A CE year, or a full CE date. */
export const ce = (y: number, m?: number, d?: number) => (m ? ymd(y, m, d ?? 1) : y);
/** A BCE year (e.g. bce(44) = 44 BCE). */
export const bce = (y: number) => 1 - y;
/** Years before present (present = today). */
export const ago = (years: number) => NOW - years;

export type Precision = 'mya' | 'ka' | 'century' | 'decade' | 'year' | 'month' | 'day';

/** Human-readable label for a year number (no month/day). */
export function yearLabel(y: number): string {
  if (y <= 0) return `${(1 - y).toLocaleString('en-US')} BCE`;
  if (y < 1000) return `${y} CE`;
  return String(y);
}

export function agoLabel(t: number): string {
  const yearsAgo = NOW - t;
  if (yearsAgo >= 1_000_000) {
    const m = yearsAgo / 1_000_000;
    return `${m >= 10 ? Math.round(m) : +m.toFixed(1)} million years ago`;
  }
  if (yearsAgo >= 10_000) return `${Math.round(yearsAgo / 1000).toLocaleString('en-US')},000 years ago`;
  return yearLabel(Math.floor(t));
}

/** Format a point in time at the given precision. */
export function formatTime(t: number, p: Precision, circa = false): string {
  const c = circa ? 'c. ' : '';
  if (p === 'mya' || p === 'ka') return c + agoLabel(t);
  const { y, m, d } = toYMD(t);
  if (p === 'century') {
    if (y <= 0) {
      const n = Math.ceil((1 - y) / 100);
      return `${c}${ordinal(n)} century BCE`;
    }
    return `${c}${ordinal(Math.ceil(y / 100))} century CE`;
  }
  if (p === 'decade') return `${c}${y > 0 ? `${Math.floor(y / 10) * 10}s` : yearLabel(y)}`;
  if (p === 'year') return c + yearLabel(y);
  if (p === 'month') return `${c}${MONTH_NAMES[m - 1]} ${yearLabel(y)}`;
  return `${c}${d} ${MONTH_NAMES[m - 1]} ${yearLabel(y)}`;
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// ---- axis ticks ----
export interface Tick { t: number; label: string }

const YEAR_STEPS = [
  1e6, 5e5, 2e5, 1e5, 5e4, 2e4, 1e4, 5e3, 2e3, 1e3, 500, 200, 100, 50, 20, 10, 5, 2, 1,
];
const MIN_TICK_PX = 90;

/** Name of the current level of detail, shown in the UI. */
export function zoomLevelName(spanYears: number): string {
  if (spanYears > 2e6) return 'Millions of years';
  if (spanYears > 2e5) return 'Hundreds of thousands of years';
  if (spanYears > 2e4) return 'Tens of thousands of years';
  if (spanYears > 3000) return 'Millennia';
  if (spanYears > 300) return 'Centuries';
  if (spanYears > 30) return 'Decades';
  if (spanYears > 2) return 'Years';
  if (spanYears > 0.1) return 'Months';
  return 'Days';
}

/** Axis ticks for the window [t0, t1] at `pxPerYear`. */
export function makeTicks(t0: number, t1: number, pxPerYear: number): Tick[] {
  const ticks: Tick[] = [];
  const span = t1 - t0;

  // Day / month ticks
  if (pxPerYear / 12 >= MIN_TICK_PX * 0.8) {
    const pxPerDay = pxPerYear / 365.25;
    const startY = Math.floor(t0);
    if (pxPerDay >= MIN_TICK_PX * 0.7) {
      const dayStep = pxPerDay >= MIN_TICK_PX ? 1 : 2;
      for (let y = startY; y <= Math.ceil(t1); y++) {
        for (let m = 1; m <= 12; m++) {
          for (let d = 1; d <= daysInMonth(y, m); d += dayStep) {
            const t = ymd(y, m, d);
            if (t < t0 - 1 / 365) continue;
            if (t > t1) return ticks;
            ticks.push({ t, label: `${d} ${MONTHS[m - 1]} ${yearLabel(y)}` });
          }
        }
      }
      return ticks;
    }
    const monthStep = pxPerYear / 12 >= MIN_TICK_PX ? 1 : 3;
    for (let y = startY; y <= Math.ceil(t1); y++) {
      for (let m = 1; m <= 12; m += monthStep) {
        const t = ymd(y, m, 1);
        if (t < t0 - 1) continue;
        if (t > t1) return ticks;
        ticks.push({ t, label: m === 1 ? yearLabel(y) : `${MONTHS[m - 1]} ${yearLabel(y)}` });
      }
    }
    return ticks;
  }

  let step = 1;
  for (const s of YEAR_STEPS) {
    if (s * pxPerYear >= MIN_TICK_PX) step = s;
    else break;
  }

  if (span > 20000 || t0 < -12000) {
    // "years ago" ticks
    const a0 = Math.floor((NOW - t1) / step) * step;
    for (let a = Math.max(0, a0); NOW - a >= t0; a += step) {
      ticks.push({ t: NOW - a, label: a === 0 ? 'Today' : agoLabel(NOW - a) });
      if (ticks.length > 200) break;
    }
    return ticks.reverse();
  }

  // BCE ticks are aligned to round BCE numbers, CE ticks to round CE numbers.
  const startN = Math.ceil(t0 / step) * step;
  for (let n = startN; n <= t1; n += step) {
    if (n > 0) ticks.push({ t: n, label: yearLabel(n) });
  }
  // BCE side
  const bceFrom = Math.max(step, Math.floor((1 - t1) / step) * step);
  for (let b = bceFrom; 1 - b >= t0; b += step) {
    if (b <= 0) continue;
    if (1 - b > t1) continue;
    ticks.push({ t: 1 - b, label: `${b.toLocaleString('en-US')} BCE` });
    if (ticks.length > 400) break;
  }
  return ticks.sort((a, b) => a.t - b.t);
}
