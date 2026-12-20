import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const logoSource = readFileSync(new URL("./BrandLogo.tsx", import.meta.url), "utf8");

describe("inline brand logo", () => {
  it("uses the approved uploaded logo with a self-contained SVG fallback", () => {
    expect(logoSource).toContain("<svg");
    expect(logoSource).toContain('viewBox="0 0 64 64"');
    expect(logoSource).toContain("USER_UPLOADED_LOGO_DATA_URI");
    expect(logoSource).toContain("onError={() => setImageFailed(true)}");
  });
});
