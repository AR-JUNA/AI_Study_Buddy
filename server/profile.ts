export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export const SUPPORTED_AVATAR_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export function normalizeDisplayName(name: string) {
  const normalized = name.trim();
  if (!normalized) throw new Error("Display name cannot be empty");
  if (normalized.length > 120) {
    throw new Error("Display name must be 120 characters or fewer");
  }
  return normalized;
}

export function normalizeUsername(username: string) {
  const normalized = username.trim().toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9_]{1,30}[a-z0-9])?$/.test(normalized)) {
    throw new Error(
      "Username must be 3–32 characters using lowercase letters, numbers, or underscores."
    );
  }
  return normalized;
}

export function validateAvatarPayload(data: Uint8Array, mimeType: string) {
  if (!(SUPPORTED_AVATAR_TYPES as readonly string[]).includes(mimeType)) {
    throw new Error("Avatar must be a PNG, JPG, or WebP image");
  }
  if (data.byteLength > MAX_AVATAR_BYTES) {
    throw new Error("Avatar image must be 2 MB or smaller");
  }
}

export function avatarStorageKey(
  openId: string,
  mimeType: (typeof SUPPORTED_AVATAR_TYPES)[number],
  uniqueSuffix: string
) {
  const extension =
    mimeType === "image/png"
      ? "png"
      : mimeType === "image/jpeg"
        ? "jpg"
        : "webp";
  return `avatars/${openId}/${uniqueSuffix}.${extension}`;
}

export function toNotificationFlags(input: {
  studyRemindersEnabled?: boolean;
  inAppAlertsEnabled?: boolean;
  emailNotificationsEnabled?: boolean;
}) {
  return {
    studyRemindersEnabled: input.studyRemindersEnabled,
    inAppAlertsEnabled: input.inAppAlertsEnabled,
    emailNotificationsEnabled: input.emailNotificationsEnabled,
  };
}
