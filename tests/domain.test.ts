import { describe, it, expect } from "vitest";
import {
  addDays,
  calories,
  dateKey,
  demoData,
  distance,
  emptyData,
  mealCalories,
  parseFood,
  validateData,
  validDate,
} from "../src/domain";
describe("local health calculations", () => {
  it("uses MET gross calories, not an arbitrary step conversion", () => {
    expect(calories("walk", 30, 60)).toBe(120);
    expect(calories("rope", 10, 60)).toBe(124);
    expect(calories("run", 30, 60)).toBe(268);
    expect(() => calories("walk", -1, 60)).toThrow();
  });
  it("calculates distance and portion correctly", () => {
    expect(distance(1000, 0.7)).toBe(0.7);
    expect(mealCalories({ grams: 250, per100: 120 })).toBe(300);
  });
  it("handles leap years and month/year boundaries", () => {
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2025-12-31", 1)).toBe("2026-01-01");
    expect(validDate("2025-02-29")).toBe(false);
    expect(validDate("2024-02-29")).toBe(true);
  });
  it("separates real empty data from demo and uses local date", () => {
    expect(emptyData().activities).toHaveLength(0);
    expect(demoData().activities.some((a) => a.date === dateKey())).toBe(true);
    validateData(demoData());
  });
  it("rejects corrupted saved records", () => {
    expect(() =>
      validateData({ ...emptyData(), profile: { weight: -1 } }),
    ).toThrow();
    expect(() =>
      validateData({ ...emptyData(), meals: [{ grams: NaN }] }),
    ).toThrow();
  });
  it("validates untrusted food model output", () => {
    expect(
      parseFood('```json\n{"name":"米饭","grams":200,"per100":130}\n```').name,
    ).toBe("米饭");
    for (const value of [
      '{"error":"not_food"}',
      '{"name":"米饭","grams":-1,"per100":130}',
      '{"name":"米饭","grams":200,"per100":99999}',
      "null",
    ])
      expect(() => parseFood(value)).toThrow();
  });
});
