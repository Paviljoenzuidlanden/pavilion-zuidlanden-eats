import { describe, it, expect } from "vitest";
import { shiftMinutes, weekMinutes, formatHours } from "@/lib/roster";

describe("roster week hours", () => {
  it("sums planned hours per person within the week only", () => {
    const m = weekMinutes([
      { user_id: "a", date: "2026-11-30", start_time: "16:30:00", end_time: "22:00:00" },
      { user_id: "a", date: "2026-12-04", start_time: "12:00", end_time: "16:15" },
      { user_id: "a", date: "2026-12-08", start_time: "12:00", end_time: "20:00" },
    ], ["2026-11-30", "2026-12-04"]);
    expect(m.get("a")).toBe(330 + 255);
    expect(m.has("b")).toBe(false);
  });
  it("handles shifts past midnight and formats hours", () => {
    expect(shiftMinutes("22:00", "00:30")).toBe(150);
    expect(formatHours(585)).toBe("9u45");
    expect(formatHours(480)).toBe("8u");
  });
});
