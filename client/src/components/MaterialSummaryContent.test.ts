import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MaterialSummaryContent } from "./MaterialSummaryContent";

describe("MaterialSummaryContent", () => {
  it("uses the shared formatted study renderer instead of raw preformatted text", () => {
    const html = renderToStaticMarkup(
      createElement(MaterialSummaryContent, {
        content: "## Summary\n\n- Key takeaway",
      })
    );

    expect(html).toContain("rounded-2xl");
    expect(html).toContain("<h3");
    expect(html).toContain("Summary");
    expect(html).toContain("<li>Key takeaway</li>");
    expect(html).not.toContain("whitespace-pre-wrap");
  });
});
