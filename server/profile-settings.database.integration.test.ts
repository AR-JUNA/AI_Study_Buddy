import { describe, expect, it } from "vitest";
import { getUserByOpenId, updateUserSettings } from "./db";
import { ENV } from "./_core/env";

const describeLive =
  process.env.VALIDATE_PROFILE_SETTINGS_DB === "1" ? describe : describe.skip;

describeLive("live profile settings persistence", () => {
  it("round-trips the current account values through the real database without changing displayed profile data", async () => {
    const before = await getUserByOpenId(ENV.ownerOpenId);
    if (!before) throw new Error("Owner profile was not found for verification.");

    const after = await updateUserSettings(before.openId, {
      name: before.name ?? null,
      avatarUrl: before.avatarUrl ?? null,
      studyRemindersEnabled: Boolean(before.studyRemindersEnabled),
      inAppAlertsEnabled: Boolean(before.inAppAlertsEnabled),
    });

    expect(after).toMatchObject({
      id: before.id,
      openId: before.openId,
      name: before.name,
      avatarUrl: before.avatarUrl,
      studyRemindersEnabled: before.studyRemindersEnabled,
      inAppAlertsEnabled: before.inAppAlertsEnabled,
    });
  });
});
