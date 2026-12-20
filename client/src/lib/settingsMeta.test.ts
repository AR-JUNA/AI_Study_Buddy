import { describe, expect, it } from "vitest";
import {
  APP_DESCRIPTION,
  APP_NAME,
  getSettingsAccountDisplay,
  APP_VERSION,
  THEME_OPTIONS,
} from "./settingsMeta";

describe("User Settings metadata", () => {
  it("exposes all supported appearance choices", () => {
    expect(THEME_OPTIONS.map(option => option.value)).toEqual([
      "light",
      "dark",
      "system",
    ]);
    expect(
      THEME_OPTIONS.every(option => option.label && option.description)
    ).toBe(true);
  });

  it("formats a signed-in account for the settings card", () => {
    expect(
      getSettingsAccountDisplay({
        name: "Ada Lovelace",
        email: "ada@example.com",
      })
    ).toEqual({
      name: "Ada Lovelace",
      email: "ada@example.com",
      initials: "A",
    });
  });

  it("falls back cleanly when account fields are unavailable", () => {
    expect(getSettingsAccountDisplay(null)).toEqual({
      name: "Student",
      email: "Signed in with Manus",
      initials: "S",
    });
  });

  it("exposes stable about and version content", () => {
    expect(APP_NAME).toBe("AI Study Buddy");
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(APP_DESCRIPTION).toContain("academic workspace");
  });
});
