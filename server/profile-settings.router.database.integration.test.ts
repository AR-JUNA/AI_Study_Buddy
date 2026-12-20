import { describe, expect, it } from "vitest";
import { ENV } from "./_core/env";
import type { TrpcContext } from "./_core/context";
import { getUserByOpenId } from "./db";
import { appRouter } from "./routers";

const describeLive =
  process.env.VALIDATE_PROFILE_SETTINGS_ROUTER === "1"
    ? describe
    : describe.skip;

describeLive("live authenticated Settings mutation", () => {
  it("returns the persisted profile through auth.updateSettings without changing displayed values", async () => {
    const before = await getUserByOpenId(ENV.ownerOpenId);
    if (!before) throw new Error("Owner profile was not found for verification.");
    if (!before.name?.trim()) {
      throw new Error("Owner profile must have a display name for safe verification.");
    }

    const caller = appRouter.createCaller({ user: before } as TrpcContext);
    const returned = await caller.auth.updateSettings({
      name: before.name,
      studyRemindersEnabled: Boolean(before.studyRemindersEnabled),
      inAppAlertsEnabled: Boolean(before.inAppAlertsEnabled),
    });
    const refreshed = await getUserByOpenId(before.openId);

    expect(returned).toMatchObject({
      id: before.id,
      name: before.name,
      avatarUrl: before.avatarUrl,
      studyRemindersEnabled: before.studyRemindersEnabled,
      inAppAlertsEnabled: before.inAppAlertsEnabled,
    });
    expect(refreshed).toMatchObject({
      id: before.id,
      name: returned?.name,
      avatarUrl: returned?.avatarUrl,
      studyRemindersEnabled: returned?.studyRemindersEnabled,
      inAppAlertsEnabled: returned?.inAppAlertsEnabled,
    });
  });
});
