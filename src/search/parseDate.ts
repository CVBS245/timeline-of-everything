import { MONTH_NAMES, NOW, ago, bce, daysInMonth, formatTime, ymd } from '../time';

export interface DateHit {
  label: string;
  start: number;
  end: number;
}

const MONTHS = MONTH_NAMES.map((m) => m.toLowerCase());
function monthIndex(s: string): number {
  const t = s.toLowerCase().replace(/\.$/, '');
  const i = MONTHS.findIndex((m) => m === t || (t.length >= 3 && m.startsWith(t)));
  return i + 1; // 0 if not found
}
const num = (s: string) => Number(s.replace(/,/g, ''));

/** Understands things like "1066", "44 BC", "1990s", "15th century", "14 March 1879", "3 million years ago". */
export function parseDateQuery(raw: string): DateHit | null {
  const q = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!q) return null;
  let m: RegExpMatchArray | null;

  if ((m = q.match(/^([\d.,]+) ?(million|m|mya|my)( years?)?( ago)?$/))) {
    const n = num(m[1]) * 1e6;
    if (!n) return null;
    return { label: formatTime(ago(n), 'mya'), start: ago(n * 1.15), end: ago(n * 0.85) };
  }
  if ((m = q.match(/^([\d.,]+) ?(thousand|k|ka|kya)?( years?)? ago$/)) || (m = q.match(/^([\d.,]+) ?(ka|kya)$/))) {
    const n = num(m[1]) * (m[2] ? 1000 : 1);
    if (!n) return null;
    return { label: `${n.toLocaleString('en-US')} years ago`, start: ago(n * 1.1 + 2), end: ago(Math.max(0, n * 0.9 - 2)) };
  }
  if ((m = q.match(/^(\d{1,2})(st|nd|rd|th) century( (bc|bce))?$/))) {
    const c = Number(m[1]);
    if (m[3]) return { label: `${m[1]}${m[2]} century BCE`, start: bce(c * 100), end: bce((c - 1) * 100) + 1 };
    return { label: `${m[1]}${m[2]} century`, start: (c - 1) * 100 + 1, end: c * 100 + 1 };
  }
  if ((m = q.match(/^(\d{3,4})s$/))) {
    const d = Number(m[1]);
    const step = d % 100 === 0 && q.length === 5 ? 10 : 10;
    return { label: `The ${m[1]}s`, start: d, end: d + step };
  }
  if ((m = q.match(/^([\d,]{1,6}) ?(bc|bce|b\.c\.|b\.c\.e\.)$/))) {
    const y = num(m[1]);
    if (!y) return null;
    return { label: `${y.toLocaleString('en-US')} BCE`, start: bce(y), end: bce(y) + 1 };
  }
  if ((m = q.match(/^(\d{1,4}) ?(ad|ce|a\.d\.|c\.e\.)?$/))) {
    const y = Number(m[1]);
    if (!y || y > Math.floor(NOW) + 1) return null;
    return { label: `The year ${y}${y < 1000 ? ' CE' : ''}`, start: y, end: y + 1 };
  }
  // ISO date
  if ((m = q.match(/^(\d{1,4})-(\d{1,2})-(\d{1,2})$/))) return day(Number(m[1]), Number(m[2]), Number(m[3]));
  // 14 March 1879 / 14 Mar, 1879
  if ((m = q.match(/^(\d{1,2}) ([a-z.]+),? (\d{1,4})( (bc|bce))?$/))) {
    const mo = monthIndex(m[2]);
    if (mo) return day(m[4] ? bce(Number(m[3])) : Number(m[3]), mo, Number(m[1]));
  }
  // March 14 1879 / March 14, 1879
  if ((m = q.match(/^([a-z.]+) (\d{1,2})(st|nd|rd|th)?,? (\d{1,4})( (bc|bce))?$/))) {
    const mo = monthIndex(m[1]);
    if (mo) return day(m[5] ? bce(Number(m[4])) : Number(m[4]), mo, Number(m[2]));
  }
  // March 1879
  if ((m = q.match(/^([a-z.]+),? (\d{3,4})$/))) {
    const mo = monthIndex(m[1]);
    if (mo) {
      const y = Number(m[2]);
      return { label: `${MONTH_NAMES[mo - 1]} ${y}`, start: ymd(y, mo, 1), end: ymd(y, mo, daysInMonth(y, mo)) + 1 / 365.25 };
    }
  }
  return null;
}

function day(y: number, mo: number, d: number): DateHit | null {
  if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
  const t = ymd(y, mo, d);
  return { label: formatTime(t, 'day'), start: t, end: t + 1 / 365.25 };
}
