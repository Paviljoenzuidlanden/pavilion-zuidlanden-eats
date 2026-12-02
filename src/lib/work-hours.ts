type RecordedHours = { user_id: string; date: string; start_time: string; end_time: string };

export function monthlyWorkedMinutes(rows: RecordedHours[], month: string): Map<string, number> {
  const totals = new Map<string, number>();
  for (const row of rows) {
    if (!row.date.startsWith(`${month}-`)) continue;
    const [startHour, startMinute] = row.start_time.split(":").map(Number);
    const [endHour, endMinute] = row.end_time.split(":").map(Number);
    const minutes = Math.max(0, endHour * 60 + endMinute - startHour * 60 - startMinute);
    totals.set(row.user_id, (totals.get(row.user_id) ?? 0) + minutes);
  }
  return totals;
}