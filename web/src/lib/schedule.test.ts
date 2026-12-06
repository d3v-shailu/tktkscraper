import { describe, expect, it } from "vitest";
import {
  autoPostingTimes,
  formatPostingTimes,
  isPlatform,
  isValidPostingTime,
  normalizePostingTimes,
} from "./schedule";

describe("posting times", () => {
  it("accepts valid 24h times only", () => {
    expect(isValidPostingTime("09:00")).toBe(true);
    expect(isValidPostingTime("23:59")).toBe(true);
    expect(isValidPostingTime("24:00")).toBe(false);
    expect(isValidPostingTime("9:00")).toBe(false);
    expect(isValidPostingTime("abc")).toBe(false);
  });

  it("normalizes, dedupes and sorts", () => {
    expect(normalizePostingTimes(["18:00", " 09:00 ", "09:00", "bogus"])).toEqual(["09:00", "18:00"]);
    expect(normalizePostingTimes("nope")).toEqual([]);
    expect(normalizePostingTimes([])).toEqual([]);
  });

  it("formats for display", () => {
    expect(formatPostingTimes(["09:00", "18:30"])).toBe("9:00 AM, 6:30 PM");
    expect(formatPostingTimes(["00:15"])).toBe("12:15 AM");
    expect(formatPostingTimes([])).toBe("—");
  });
});

describe("platforms", () => {
  it("validates platform values", () => {
    expect(isPlatform("youtube")).toBe(true);
    expect(isPlatform("tiktok")).toBe(true);
    expect(isPlatform("twitter")).toBe(false);
  });
});

describe("autoPostingTimes", () => {
  it("spreads the day evenly starting at 00:00", () => {
    expect(autoPostingTimes(1)).toEqual(["00:00"]);
    expect(autoPostingTimes(2)).toEqual(["00:00", "12:00"]);
    expect(autoPostingTimes(3)).toEqual(["00:00", "08:00", "16:00"]);
    expect(autoPostingTimes(4)).toEqual(["00:00", "06:00", "12:00", "18:00"]);
    expect(autoPostingTimes(6)).toEqual(["00:00", "04:00", "08:00", "12:00", "16:00", "20:00"]);
  });

  it("handles non-divisible days with minute precision", () => {
    expect(autoPostingTimes(5)).toEqual(["00:00", "04:48", "09:36", "14:24", "19:12"]);
  });

  it("clamps to the 1-6 daily cap", () => {
    expect(autoPostingTimes(0)).toEqual(["00:00"]);
    expect(autoPostingTimes(99)).toHaveLength(6);
    expect(autoPostingTimes(2.4)).toEqual(["00:00", "12:00"]);
  });
});
