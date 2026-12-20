export type QuizStopRequestHandler = (destination: string) => void;

type ActiveQuizSession = {
  quizId: number;
  onRequestStop: QuizStopRequestHandler;
};

export function createQuizSessionRegistry() {
  let session: ActiveQuizSession | null = null;

  return {
    get activeQuizId() {
      return session?.quizId ?? null;
    },
    register(quizId: number, onRequestStop: QuizStopRequestHandler) {
      session = { quizId, onRequestStop };

      return () => {
        if (session?.quizId === quizId) session = null;
      };
    },
    requestNavigation(destination: string) {
      if (!session) return false;
      session.onRequestStop(destination);
      return true;
    },
  };
}
