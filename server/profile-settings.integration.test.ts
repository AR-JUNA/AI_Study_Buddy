import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({ updateUserSettings: vi.fn() }));
vi.mock("./storage", () => ({ storagePut: vi.fn() }));

import { updateUserSettings } from "./db";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";
import { storagePut } from "./storage";

const user = {
  id: 1,
  openId: "settings-user",
  name: "Favors Adam",
  email: "favors@example.com",
  avatarUrl: null,
  studyRemindersEnabled: 1,
  inAppAlertsEnabled: 1,
  loginMethod: "google",
  role: "user",
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
} as NonNullable<TrpcContext["user"]>;

function caller() {
  return appRouter.createCaller({ user } as TrpcContext);
}

beforeEach(() => {
  vi.mocked(updateUserSettings).mockReset();
  vi.mocked(storagePut).mockReset();
});

describe("auth.updateSettings persistence", () => {
  it("persists and returns a name-only update", async () => {
    const saved = { ...user, name: "Ada Lovelace" };
    vi.mocked(updateUserSettings).mockResolvedValue(saved);

    await expect(caller().auth.updateSettings({ name: "  Ada Lovelace  " })).resolves.toEqual(saved);

    expect(updateUserSettings).toHaveBeenCalledWith("settings-user", {
      name: "Ada Lovelace",
      avatarUrl: undefined,
      studyRemindersEnabled: undefined,
      inAppAlertsEnabled: undefined,
    });
  });

  it("persists and returns an avatar-only update", async () => {
    const avatarUrl = "/manus-storage/avatars/settings-user/avatar.png";
    const saved = { ...user, avatarUrl };
    vi.mocked(storagePut).mockResolvedValue({
      key: "avatars/settings-user/avatar.png",
      url: avatarUrl,
    });
    vi.mocked(updateUserSettings).mockResolvedValue(saved);

    await expect(
      caller().auth.updateSettings({
        avatar: { base64: Buffer.from("avatar-bytes").toString("base64"), mimeType: "image/png" },
      })
    ).resolves.toEqual(saved);

    expect(storagePut).toHaveBeenCalledWith(
      expect.stringMatching(/^avatars\/settings-user\/.+\.png$/),
      expect.any(Buffer),
      "image/png"
    );
    expect(updateUserSettings).toHaveBeenCalledWith("settings-user", {
      name: undefined,
      avatarUrl,
      studyRemindersEnabled: undefined,
      inAppAlertsEnabled: undefined,
    });
  });

  it("persists and returns one mixed profile and notification update", async () => {
    const avatarUrl = "/manus-storage/avatars/settings-user/avatar.webp";
    const saved = {
      ...user,
      name: "Grace Hopper",
      avatarUrl,
      studyRemindersEnabled: 0,
      inAppAlertsEnabled: 1,
    };
    vi.mocked(storagePut).mockResolvedValue({
      key: "avatars/settings-user/avatar.webp",
      url: avatarUrl,
    });
    vi.mocked(updateUserSettings).mockResolvedValue(saved);

    await expect(
      caller().auth.updateSettings({
        name: "Grace Hopper",
        avatar: { base64: Buffer.from("avatar-bytes").toString("base64"), mimeType: "image/webp" },
        studyRemindersEnabled: false,
        inAppAlertsEnabled: true,
      })
    ).resolves.toEqual(saved);

    expect(updateUserSettings).toHaveBeenCalledWith("settings-user", {
      name: "Grace Hopper",
      avatarUrl,
      studyRemindersEnabled: false,
      inAppAlertsEnabled: true,
    });
  });
});
