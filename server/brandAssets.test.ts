import { describe, expect, it } from "vitest";
import { BRAND_ASSET_DEFINITIONS } from "./brandAssets";

describe("public brand asset definitions", () => {
  it("keeps the user-uploaded logo and favicon behind stable application routes", () => {
    expect(BRAND_ASSET_DEFINITIONS.logo.storageKey).toBe(
      "ai-study-buddy-original-user-logo_a9e9d2cb.png",
    );
    expect(BRAND_ASSET_DEFINITIONS.favicon.storageKey).toBe(
      "ai-study-buddy-favicon_1e420764.png",
    );
    expect(BRAND_ASSET_DEFINITIONS.logo.contentType).toBe("image/png");
    expect(BRAND_ASSET_DEFINITIONS.favicon.contentType).toBe("image/png");
  });
});
