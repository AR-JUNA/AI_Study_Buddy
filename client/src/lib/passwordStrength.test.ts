import { describe, expect, it } from "vitest";
import {
  getPasswordStrength,
  PASSWORD_STRENGTH_MAX_SCORE,
} from "./passwordStrength";

describe("password strength", () => {
  it("starts with a neutral prompt before a learner types a password", () => {
    expect(getPasswordStrength("")).toMatchObject({
      score: 0,
      label: "Start typing",
    });
  });

  it("scores password length and character variety in real time", () => {
    expect(getPasswordStrength("password")).toMatchObject({
      score: 2,
      label: "Weak",
    });
    expect(getPasswordStrength("StudyBuddy7")).toMatchObject({
      score: 4,
      label: "Good",
    });
    expect(getPasswordStrength("StudyBuddy7!")).toMatchObject({
      score: PASSWORD_STRENGTH_MAX_SCORE,
      label: "Strong",
    });
  });
});
