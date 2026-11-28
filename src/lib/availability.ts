import { addDays, format } from "date-fns";

const iso = (d: Date) => format(d, "yyyy-MM-dd");
const at = (d: string) => new Date(d + "T12:00");

export const AVAILABILITY_WEEKS = 8;

/** All dates on which availability can be entered, today through eight weeks ahead. */
export const availabilityDates = (from = new Date()) =>
  Array.from({ length: AVAILABILITY_WEEKS * 7 + 1 }, (_, i) => iso(addDays(from, i)));

/** All dates between from and to (inclusive) falling on the given weekday (0 = zondag). */
export function recurringDates(weekday: number, from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = at(from); iso(d) <= to; d = addDays(d, 1)) if (d.getDay() === weekday) out.push(iso(d));
  return out;
}

/** Shift a date by a whole number of weeks. */
export const shiftWeeks = (d: string, weeks: number) => iso(addDays(at(d), weeks * 7));
