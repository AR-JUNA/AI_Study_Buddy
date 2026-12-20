import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  FormattedStudyResponse,
  parseFormattedStudyResponse,
} from "./FormattedStudyResponse";

describe("FormattedStudyResponse", () => {
  const content = "-\n- ## Core idea\n\n**Important:** Keep the definition concise.\n\n- First real list item\n- Second real list item";

  it("converts headings, spacing, and meaningful lists into structured blocks", () => {
    expect(parseFormattedStudyResponse(content)).toEqual([
      { type: "heading", text: "Core idea" },
      { type: "paragraph", text: "**Important:** Keep the definition concise." },
      { type: "list", items: ["First real list item", "Second real list item"] },
    ]);
  });

  it("renders dark bold headings and semantic list items without a standalone dash artifact", () => {
    const html = renderToStaticMarkup(
      createElement(FormattedStudyResponse, { content })
    );

    expect(html).toContain("text-[#152b35]");
    expect(html).toContain("font-bold");
    expect(html).toContain("<ul");
    expect(html).toContain("<li>First real list item</li>");
    expect(html).not.toContain(">-<");
  });

  it("renders source-preserved mathematical expressions as readable inline code", () => {
    const html = renderToStaticMarkup(
      createElement(FormattedStudyResponse, {
        content: "## Equation\n\nThe relationship is `F = ma`.",
      })
    );

    expect(html).toContain("font-mono");
    expect(html).toContain("<code");
    expect(html).toContain("F = ma");
  });
});
