import { describe, expect, it } from "vitest";
import {
  avatarStorageKey,
  MAX_AVATAR_BYTES,
  normalizeDisplayName,
  normalizeUsername,
  toNotificationFlags,
  validateAvatarPayload,
} from "./profile";

describe("profile settings validation", () => {
  it("trims and validates display names", () => {
    expect(normalizeDisplayName("  Ada Lovelace  ")).toBe("Ada Lovelace");
    expect(() => normalizeDisplayName("   ")).toThrow(/cannot be empty/);
    expect(() => normalizeDisplayName("a".repeat(121))).toThrow(/120/);
  });

  it("normalizes safe account usernames", () => {
    expect(normalizeUsername("  Ada_Study42 ")).toBe("ada_study42");
    expect(() => normalizeUsername("ab")).toThrow(/3–32/);
    expect(() => normalizeUsername("ada-study")).toThrow(/lowercase letters/);
  });

  it("accepts supported avatar images within the upload limit", () => {
    expect(() =>
      validateAvatarPayload(new Uint8Array(128), "image/png")
    ).not.toThrow();
    expect(() =>
      validateAvatarPayload(new Uint8Array(128), "image/jpeg")
    ).not.toThrow();
    expect(() =>
      validateAvatarPayload(new Uint8Array(128), "image/webp")
    ).not.toThrow();
    expect(() =>
      validateAvatarPayload(new Uint8Array(128), "image/gif")
    ).toThrow(/PNG/);
    expect(() =>
      validateAvatarPayload(new Uint8Array(MAX_AVATAR_BYTES + 1), "image/png")
    ).toThrow(/2 MB/);
  });

  it("uses a unique MIME-matched key for each saved avatar", () => {
    expect(avatarStorageKey("user-1", "image/png", "first")).toBe(
      "avatars/user-1/first.png"
    );
    expect(avatarStorageKey("user-1", "image/jpeg", "second")).toBe(
      "avatars/user-1/second.jpg"
    );
    expect(avatarStorageKey("user-1", "image/webp", "third")).toBe(
      "avatars/user-1/third.webp"
    );
  });

  it("preserves notification preference choices for persistence", () => {
    expect(
      toNotificationFlags({
        studyRemindersEnabled: false,
        inAppAlertsEnabled: true,
        emailNotificationsEnabled: false,
      })
    ).toEqual({
      studyRemindersEnabled: false,
      inAppAlertsEnabled: true,
      emailNotificationsEnabled: false,
    });
    expect(toNotificationFlags({})).toEqual({
      studyRemindersEnabled: undefined,
      inAppAlertsEnabled: undefined,
      emailNotificationsEnabled: undefined,
    });
  });
});
