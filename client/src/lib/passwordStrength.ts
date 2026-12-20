export type PasswordStrength = {
  score: number;
  label: "Start typing" | "Weak" | "Fair" | "Good" | "Strong";
  summary: string;
  colorClass: string;
};

export const PASSWORD_STRENGTH_MAX_SCORE = 5;

export function getPasswordStrength(password: string): PasswordStrength {
  if (!password) {
    return {
      score: 0,
      label: "Start typing",
      summary: "Use at least 8 characters with upper- and lower-case letters, a number, and a symbol.",
      colorClass: "bg-[#dbe8e5]",
    };
  }

  const score = [
    password.length >= 8,
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;

  if (score <= 2) {
    return {
      score,
      label: "Weak",
      summary: "Add more character types to make this password harder to guess.",
      colorClass: "bg-[#d97757]",
    };
  }
  if (score === 3) {
    return {
      score,
      label: "Fair",
      summary: "Add another character type for a stronger password.",
      colorClass: "bg-[#d7a043]",
    };
  }
  if (score === 4) {
    return {
      score,
      label: "Good",
      summary: "This password has a good mix of character types.",
      colorClass: "bg-[#2d8476]",
    };
  }
  return {
    score,
    label: "Strong",
    summary: "This password has a strong mix of character types.",
    colorClass: "bg-[#19705f]",
  };
}
