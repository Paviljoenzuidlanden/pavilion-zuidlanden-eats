import { describe, it, expect } from "vitest";
import { availabilityDates, recurringDates, shiftWeeks } from "@/lib/availability";

describe("beschikbaarheidsperiode", () => {
  it("laat acht volledige weken vooruit toe", () => {
    const dates = availabilityDates(new Date("2026-11-22T12:00:00"));
    expect(dates).toHaveLength(57);
    expect(dates[0]).toBe("2026-11-22");
    expect(dates[56]).toBe("2027-01-17");
    expect(recurringDates(5, dates[0], dates[56])).toHaveLength(8);
  });
});

describe("terugkerende beschikbaarheid", () => {
  it("geeft elke vrijdag binnen de periode", () => {
    expect(recurringDates(5, "2026-11-22", "2026-12-13")).toEqual(["2026-11-27", "2026-12-04", "2026-12-11"]);
  });
  it("vorige week kopiëren schuift precies 7 dagen", () => {
    expect(shiftWeeks("2026-11-27", 1)).toBe("2026-12-04");
    expect(shiftWeeks("2026-12-04", -1)).toBe("2026-11-27");
  });
});
