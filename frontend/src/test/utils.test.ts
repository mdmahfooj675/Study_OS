import { describe, expect, it } from "vitest";
import { formatHoursDecimal, formatMinutes } from "@/utils";

describe("formatting utilities", () => {
  it("formats minutes cleanly", () => {
    expect(formatMinutes(0)).toBe("0m");
    expect(formatMinutes(45)).toBe("45m");
    expect(formatMinutes(60)).toBe("1h");
    expect(formatMinutes(135)).toBe("2h 15m");
  });

  it("formats decimal hours cleanly", () => {
    expect(formatHoursDecimal(90)).toBe("1.5h");
    expect(formatHoursDecimal(0)).toBe("0.0h");
  });
});
