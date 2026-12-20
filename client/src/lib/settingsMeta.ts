import type { ThemePreference } from "@/contexts/ThemeContext";

export const APP_NAME = "AI Study Buddy";
export const APP_VERSION = "1.0.0";
export const APP_DESCRIPTION =
  "A private academic workspace for grounded summaries, flashcards, quizzes, planning, and progress insights.";

export function getSettingsAccountDisplay(
  user?: {
    name?: string | null;
    email?: string | null;
  } | null
) {
  const name = user?.name || "Student";
  const email = user?.email || "Signed in with Manus";
  return {
    name,
    email,
    initials: name.charAt(0).toUpperCase() || "S",
  };
}

export const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  description: string;
}> = [
  {
    value: "light",
    label: "Light",
    description: "A bright, focused workspace for daytime study.",
  },
  {
    value: "dark",
    label: "Dark",
    description: "A softer low-light canvas for evening sessions.",
  },
  {
    value: "system",
    label: "System",
    description: "Follow your device's light or dark preference.",
  },
];

export const LANGUAGE_OPTIONS = [
  { value: "en", label: "English", description: "Assistant replies in English." },
  { value: "fr", label: "Français", description: "L’assistant répond en français." },
  { value: "es", label: "Español", description: "El asistente responde en español." },
] as const;
