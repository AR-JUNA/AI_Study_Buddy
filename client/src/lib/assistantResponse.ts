export function normalizeAssistantResponse(content: string) {
  return content
    .replace(/\r\n/g, "\n")
    .replace(/^\s*-\s*$/gm, "")
    .replace(/^(?:[-–—]\s*)+(#{1,6}\s+)/gm, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
