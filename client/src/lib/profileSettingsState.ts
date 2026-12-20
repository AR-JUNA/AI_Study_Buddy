type SettingsUser = {
  name?: string | null;
  username?: string | null;
  studyRemindersEnabled?: number | boolean | null;
  inAppAlertsEnabled?: number | boolean | null;
  emailNotificationsEnabled?: number | boolean | null;
  themePreference?: "light" | "dark" | "system" | null;
  languagePreference?: "en" | "fr" | "es" | null;
  highContrastEnabled?: number | boolean | null;
  safeLearningMode?: number | boolean | null;
};

export function getProfileSettingsDraft(user: SettingsUser | null | undefined) {
  return {
    displayName: user?.name ?? "",
    username: user?.username ?? "",
    studyRemindersEnabled: Boolean(user?.studyRemindersEnabled ?? 1),
    inAppAlertsEnabled: Boolean(user?.inAppAlertsEnabled ?? 1),
    emailNotificationsEnabled: Boolean(user?.emailNotificationsEnabled ?? 1),
    themePreference: user?.themePreference ?? "system",
    languagePreference: user?.languagePreference ?? "en",
    highContrastEnabled: Boolean(user?.highContrastEnabled ?? 0),
    safeLearningMode: Boolean(user?.safeLearningMode ?? 1),
  };
}

export function buildProfileSettingsUpdate(input: {
  displayName: string;
  username: string;
  avatar?: { base64: string; mimeType: "image/png" | "image/jpeg" | "image/webp" } | null;
  removeAvatar: boolean;
  studyRemindersEnabled: boolean;
  inAppAlertsEnabled: boolean;
  emailNotificationsEnabled: boolean;
  themePreference: "light" | "dark" | "system";
  languagePreference: "en" | "fr" | "es";
  highContrastEnabled: boolean;
  safeLearningMode: boolean;
}) {
  return {
    name: input.displayName.trim(),
    username: input.username.trim(),
    avatar: input.avatar ?? undefined,
    removeAvatar: input.removeAvatar || undefined,
    studyRemindersEnabled: input.studyRemindersEnabled,
    inAppAlertsEnabled: input.inAppAlertsEnabled,
    emailNotificationsEnabled: input.emailNotificationsEnabled,
    themePreference: input.themePreference,
    languagePreference: input.languagePreference,
    highContrastEnabled: input.highContrastEnabled,
    safeLearningMode: input.safeLearningMode,
  };
}
