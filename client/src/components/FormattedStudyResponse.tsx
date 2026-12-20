import React from "react";
import { normalizeAssistantResponse } from "@/lib/assistantResponse";

function renderInline(text: string, key: string) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong
          key={`${key}-strong-${index}`}
          className="font-bold text-[#152b35] dark:text-white"
        >
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={`${key}-code-${index}`}
          className="rounded bg-[#e9f3f1] px-1.5 py-0.5 font-mono text-[0.9em] font-semibold text-[#143d45] dark:bg-white/10 dark:text-[#bfe8df]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

export type FormattedStudyBlock =
  | { type: "heading"; text: string }
  | { type: "list"; items: string[] }
  | { type: "paragraph"; text: string };

export function parseFormattedStudyResponse(content: string) {
  const lines = normalizeAssistantResponse(content).split("\n");
  const blocks: FormattedStudyBlock[] = [];

  for (let index = 0; index < lines.length; ) {
    const line = lines[index]?.trim() ?? "";
    if (!line) {
      index += 1;
      continue;
    }

    const heading = line.match(/^#{1,3}\s+(.+)$/);
    if (heading) {
      blocks.push({ type: "heading", text: heading[1] });
      index += 1;
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^[-*]\s+/.test(lines[index]?.trim() ?? "")) {
        items.push((lines[index]?.trim() ?? "").replace(/^[-*]\s+/, ""));
        index += 1;
      }
      blocks.push({ type: "list", items });
      continue;
    }

    blocks.push({ type: "paragraph", text: line });
    index += 1;
  }

  return blocks;
}

export function FormattedStudyResponse({ content }: { content: string }) {
  const blocks = parseFormattedStudyResponse(content);

  return (
    <div className="space-y-3 text-sm text-foreground">
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          return (
            <h3
              key={`heading-${index}`}
              className="pt-1 text-[15px] font-bold leading-6 text-[#152b35] dark:text-white"
            >
              {renderInline(block.text, `heading-${index}`)}
            </h3>
          );
        }
        if (block.type === "list") {
          return (
            <ul key={`list-${index}`} className="list-disc space-y-1 pl-5 marker:text-primary">
              {block.items.map((item, itemIndex) => (
                <li key={`list-${index}-${itemIndex}`}>
                  {renderInline(item, `list-${index}-${itemIndex}`)}
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={`paragraph-${index}`} className="leading-6">
            {renderInline(block.text, `paragraph-${index}`)}
          </p>
        );
      })}
    </div>
  );
}
