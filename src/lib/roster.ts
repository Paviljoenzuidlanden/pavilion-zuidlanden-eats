export type RosterShift = { user_id: string; date: string; start_time: string; end_time: string };

/** Minutes between two "HH:MM(:SS)" times; an end before start counts as past midnight. */
export function shiftMinutes(start: string, end: string): number {
  const m = (t: string) => { const [h, mi] = t.split(":").map(Number); return h * 60 + mi; };
  let d = m(end) - m(start);
  if (d < 0) d += 24 * 60;
  return d;
}

/** Planned minutes per staff member within the given dates. */
export function weekMinutes(shifts: RosterShift[], dates: string[]): Map<string, number> {
  const set = new Set(dates);
  const out = new Map<string, number>();
  for (const s of shifts) {
    if (!set.has(s.date)) continue;
    out.set(s.user_id, (out.get(s.user_id) ?? 0) + shiftMinutes(s.start_time, s.end_time));
  }
  return out;
}

export function formatHours(min: number): string {
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h}u${String(m).padStart(2, "0")}` : `${h}u`;
}
