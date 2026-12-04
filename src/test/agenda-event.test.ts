import { describe, expect, it } from "vitest";
import { kerstfreubelEvent, pubquizJanuariEvent, pubquizFebruariEvent, pubquizMaartEvent, eindejaarsborrelEvent, isQuizFull, quizEventKey } from "@/pages/Agenda";

describe("Kerstfreubelavond", () => {
  it("vindt plaats op 26 november van 19:30 tot 22:30", () => {
    expect(kerstfreubelEvent.date).toBe("26");
    expect(kerstfreubelEvent.month).toBe("Nov");
    expect(kerstfreubelEvent.time).toBe("19:30 – 22:30");
  });
  it("kost 22,50 per persoon", () => {
    expect(kerstfreubelEvent.pricePerPerson).toBe(22.5);
  });
  it("omvat twee consumpties", () => {
    expect(kerstfreubelEvent.includedDrinks).toBe(2);
  });
});

describe("Pubquiz januari", () => {
  it("vindt plaats op 14 januari", () => {
    expect(pubquizJanuariEvent.date).toBe("14");
    expect(pubquizJanuariEvent.month).toBe("Jan");
    expect(pubquizJanuariEvent.title).toBe("Zuidlanden Pubquiz");
  });
  it("accepteert teams tot 14 en gebruikt daarna de reservelijst", () => {
    expect(pubquizJanuariEvent.hideSignup).not.toBe(true);
    expect(pubquizJanuariEvent.teams).toBe(true);
    expect(pubquizJanuariEvent.maxTeams).toBe(14);
    expect(isQuizFull(pubquizJanuariEvent, 13)).toBe(false);
    expect(isQuizFull(pubquizJanuariEvent, 14)).toBe(true);
  });
  it("laat het thema nog open", () => {
    expect(pubquizJanuariEvent.description).toContain("Thema volgt nog");
  });
});

describe("Pubquiz februari", () => {
  it("vindt plaats op 11 februari", () => {
    expect(pubquizFebruariEvent.date).toBe("11");
    expect(pubquizFebruariEvent.month).toBe("Feb");
    expect(pubquizFebruariEvent.title).toBe("Zuidlanden Pubquiz");
  });
  it("accepteert teams tot 14 en gebruikt daarna de reservelijst", () => {
    expect(pubquizFebruariEvent.hideSignup).not.toBe(true);
    expect(pubquizFebruariEvent.teams).toBe(true);
    expect(pubquizFebruariEvent.maxTeams).toBe(14);
    expect(isQuizFull(pubquizFebruariEvent, 13)).toBe(false);
    expect(isQuizFull(pubquizFebruariEvent, 14)).toBe(true);
  });
  it("staat in het teken van liefde en Valentijnsdag", () => {
    expect(pubquizFebruariEvent.description).toContain("liefde");
    expect(pubquizFebruariEvent.description).toContain("Valentijnsdag");
  });
});

describe("Pubquiz maart", () => {
  it("vindt plaats op 11 maart", () => {
    expect(pubquizMaartEvent.date).toBe("11");
    expect(pubquizMaartEvent.month).toBe("Mrt");
    expect(pubquizMaartEvent.title).toBe("Zuidlanden Pubquiz");
  });
  it("staat onder voorbehoud", () => {
    expect(pubquizMaartEvent.description).toContain("onder voorbehoud");
  });
  it("heeft nog geen aanmeldingsknop", () => {
    expect(pubquizMaartEvent.hideSignup).toBe(true);
  });
});

describe("Eindejaarsborrel", () => {
  it("vindt plaats op 31 december", () => {
    expect(eindejaarsborrelEvent.date).toBe("31");
    expect(eindejaarsborrelEvent.month).toBe("Dec");
    expect(eindejaarsborrelEvent.title).toBe("Eindejaarsborrel");
  });
  it("meldt dat meer informatie volgt", () => {
    expect(eindejaarsborrelEvent.description).toContain("Meer informatie volgt nog");
  });
  it("heeft nog geen aanmeldingsknop", () => {
    expect(eindejaarsborrelEvent.hideSignup).toBe(true);
  });
});

import { isMonthOver } from "@/pages/Agenda";
describe("pubquiz capacity isolation", () => {
  it("keeps capacity state separate for each event date", () => {
    expect(quizEventKey(pubquizJanuariEvent)).not.toBe(quizEventKey(pubquizFebruariEvent));
  });
  it("preserves the existing December limit", () => {
    const december = { ...pubquizJanuariEvent, date: "10", month: "Dec", maxTeams: undefined };
    expect(isQuizFull(december, 11)).toBe(false);
    expect(isQuizFull(december, 12)).toBe(true);
  });
});
describe("agenda month expiry", () => {
  it("hides November only after the month has ended", () => {
    expect(isMonthOver("Nov", new Date(2026, 10, 30, 23))).toBe(false);
    expect(isMonthOver("Nov", new Date(2026, 11, 1, 0, 1))).toBe(true);
    expect(isMonthOver("Jan", new Date(2026, 11, 1))).toBe(false);
  });
});
