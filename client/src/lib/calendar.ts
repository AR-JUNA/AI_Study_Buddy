export type CalendarTask = {
  id: number;
  title: string;
  description?: string | null;
  dueAt: string | Date;
  estimatedMinutes: number;
};

function icalDate(value: Date) {
  return value
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

function escapeIcs(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

export function createStudyTasksIcs(
  tasks: CalendarTask[],
  calendarName = "AI Study Buddy"
) {
  const now = icalDate(new Date());
  const events = tasks.map(task => {
    const start = new Date(task.dueAt);
    const end = new Date(
      start.getTime() + Math.max(task.estimatedMinutes, 5) * 60_000
    );
    return [
      "BEGIN:VEVENT",
      `UID:study-task-${task.id}@ai-study-buddy`,
      `DTSTAMP:${now}`,
      `DTSTART:${icalDate(start)}`,
      `DTEND:${icalDate(end)}`,
      `SUMMARY:${escapeIcs(task.title)}`,
      task.description ? `DESCRIPTION:${escapeIcs(task.description)}` : "",
      "END:VEVENT",
    ]
      .filter(Boolean)
      .join("\r\n");
  });
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AI Study Buddy//Study Tasks//EN",
    `X-WR-CALNAME:${escapeIcs(calendarName)}`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...events,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function downloadIcs(
  content: string,
  fileName = "ai-study-buddy-study-plan.ics"
) {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
