import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MaterialSummaryTabContent } from "./MaterialSummaryTabContent";

describe("MaterialSummaryTabContent", () => {
  it("routes Summary-tab content through the formatted renderer instead of raw preformatted text", () => {
    const html = renderToStaticMarkup(
      createElement(MaterialSummaryTabContent, {
        isLoading: false,
        content: "## Revision focus\n\n- Define the term\n- Compare the examples",
        isGenerating: false,
        onGenerate: () => undefined,
      })
    );

    expect(html).toContain("<h3");
    expect(html).toContain("Revision focus");
    expect(html).toContain("<li>Define the term</li>");
    expect(html).toContain("<li>Compare the examples</li>");
    expect(html).toContain("Regenerate summary");
    expect(html).not.toContain("whitespace-pre-wrap");
  });
});
