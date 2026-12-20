import { describe, expect, it } from "vitest";
import {
  buildProfileSettingsUpdate,
  getProfileSettingsDraft,
} from "./profileSettingsState";

describe("profile settings state", () => {
  it("hydrates the profile draft when the authenticated user becomes available", () => {
    expect(
      getProfileSettingsDraft({
        name: "Ada Lovelace",
        username: "ada_study",
        studyRemindersEnabled: 0,
        inAppAlertsEnabled: 1,
        emailNotificationsEnabled: 0,
        themePreference: "dark",
        languagePreference: "fr",
        highContrastEnabled: 1,
        safeLearningMode: 0,
      })
    ).toEqual({
      displayName: "Ada Lovelace",
      username: "ada_study",
      studyRemindersEnabled: false,
      inAppAlertsEnabled: true,
      emailNotificationsEnabled: false,
      themePreference: "dark",
      languagePreference: "fr",
      highContrastEnabled: true,
      safeLearningMode: false,
    });
  });

  it("builds one normalized update containing name, avatar, and preferences", () => {
    expect(
      buildProfileSettingsUpdate({
        displayName: "  Ada Lovelace  ",
        username: "  ada_study  ",
        avatar: { base64: "encoded", mimeType: "image/png" },
        removeAvatar: false,
        studyRemindersEnabled: true,
        inAppAlertsEnabled: false,
        emailNotificationsEnabled: true,
        themePreference: "dark",
        languagePreference: "es",
        highContrastEnabled: true,
        safeLearningMode: true,
      })
    ).toEqual({
      name: "Ada Lovelace",
      username: "ada_study",
      avatar: { base64: "encoded", mimeType: "image/png" },
      removeAvatar: undefined,
      studyRemindersEnabled: true,
      inAppAlertsEnabled: false,
      emailNotificationsEnabled: true,
      themePreference: "dark",
      languagePreference: "es",
      highContrastEnabled: true,
      safeLearningMode: true,
    });
  });
});
