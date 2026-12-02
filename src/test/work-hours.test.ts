import { describe, expect, it } from "vitest";
import { monthlyWorkedMinutes } from "@/lib/work-hours";

describe("gewerkte maandtotalen per medewerker", () => {
  it("telt meerdere registraties per medewerker op zonder medewerkers of maanden te vermengen", () => {
    const totals = monthlyWorkedMinutes([
      { user_id: "anna", date: "2026-12-01", start_time: "16:00:00", end_time: "22:00:00" },
      { user_id: "anna", date: "2026-12-02", start_time: "12:15:00", end_time: "15:45:00" },
      { user_id: "bas", date: "2026-12-02", start_time: "17:00:00", end_time: "21:15:00" },
      { user_id: "anna", date: "2026-11-30", start_time: "12:00:00", end_time: "23:00:00" },
      { user_id: "anna", date: "2027-01-01", start_time: "12:00:00", end_time: "23:00:00" },
    ], "2026-12");
    expect(totals.get("anna")).toBe(570);
    expect(totals.get("bas")).toBe(255);
    expect(monthlyWorkedMinutes([], "2026-12").size).toBe(0);
  });
});