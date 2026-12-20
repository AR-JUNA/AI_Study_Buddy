export const QUIZ_SECONDS_PER_QUESTION = 60;

export function getQuizDurationSeconds(questionCount: number) {
  const normalizedCount = Number.isFinite(questionCount)
    ? Math.max(0, Math.floor(questionCount))
    : 0;

  return normalizedCount * QUIZ_SECONDS_PER_QUESTION;
}

export function getQuizDeadline(
  nowMs: number,
  questionCount: number,
  storedDeadline?: string | null
) {
  const parsedDeadline = Number(storedDeadline);

  if (Number.isFinite(parsedDeadline) && parsedDeadline > 0) {
    return parsedDeadline;
  }

  return nowMs + getQuizDurationSeconds(questionCount) * 1000;
}

export function getQuizSecondsRemaining(deadlineMs: number, nowMs: number) {
  return Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));
}

export function isQuizTimerExpired(deadlineMs: number, nowMs: number) {
  return getQuizSecondsRemaining(deadlineMs, nowMs) === 0;
}

type QuizTimerHandle = ReturnType<typeof setInterval>;

type StartQuizTimerOptions = {
  deadlineMs: number;
  onTick: (secondsRemaining: number) => void;
  onExpire: () => void;
  now?: () => number;
  schedule?: (callback: () => void, delayMs: number) => QuizTimerHandle;
  cancel?: (handle: QuizTimerHandle) => void;
};

export function startQuizTimer({
  deadlineMs,
  onTick,
  onExpire,
  now = () => Date.now(),
  schedule = (callback, delayMs) => setInterval(callback, delayMs),
  cancel = handle => clearInterval(handle),
}: StartQuizTimerOptions) {
  let hasExpired = false;
  let intervalHandle: QuizTimerHandle | undefined;

  const tick = () => {
    const secondsRemaining = getQuizSecondsRemaining(deadlineMs, now());
    onTick(secondsRemaining);

    if (!hasExpired && secondsRemaining === 0) {
      hasExpired = true;
      if (intervalHandle !== undefined) cancel(intervalHandle);
      onExpire();
    }
  };

  intervalHandle = schedule(tick, 1000);
  tick();

  return () => {
    if (intervalHandle !== undefined) cancel(intervalHandle);
  };
}

export function formatQuestionTime(totalSeconds: number) {
  const normalizedSeconds = Math.max(0, Math.floor(totalSeconds));
  if (normalizedSeconds < 60) {
    return `${normalizedSeconds}s`;
  }

  const minutes = Math.floor(normalizedSeconds / 60);
  const seconds = normalizedSeconds % 60;
  return seconds ? `${minutes}m ${seconds}s` : `${minutes}m`;
}

export function formatQuizTime(totalSeconds: number) {
  const normalizedSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(normalizedSeconds / 60);
  const seconds = normalizedSeconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function getQuizTimerStorageKey(quizId: number) {
  return `ai-study-buddy:quiz-deadline:${quizId}`;
}
