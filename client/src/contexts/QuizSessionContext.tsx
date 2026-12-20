import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import { createQuizSessionRegistry } from "@/lib/quizSession";

type StopRequestHandler = (destination: string) => void;

type QuizSessionContextValue = {
  activeQuizId: number | null;
  registerQuizSession: (
    quizId: number,
    onRequestStop: StopRequestHandler
  ) => () => void;
  requestNavigation: (destination: string) => boolean;
};

const QuizSessionContext = createContext<QuizSessionContextValue | null>(null);

export function QuizSessionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const registryRef = useRef(createQuizSessionRegistry());
  const [activeQuizId, setActiveQuizId] = useState<number | null>(null);

  const registerQuizSession = useCallback(
    (quizId: number, onRequestStop: StopRequestHandler) => {
      const unregister = registryRef.current.register(quizId, onRequestStop);
      setActiveQuizId(registryRef.current.activeQuizId);

      return () => {
        unregister();
        setActiveQuizId(registryRef.current.activeQuizId);
      };
    },
    []
  );

  const requestNavigation = useCallback((destination: string) => {
    return registryRef.current.requestNavigation(destination);
  }, []);

  return (
    <QuizSessionContext.Provider
      value={{ activeQuizId, registerQuizSession, requestNavigation }}
    >
      {children}
    </QuizSessionContext.Provider>
  );
}

export function useQuizSession() {
  const context = useContext(QuizSessionContext);
  if (!context) {
    throw new Error("useQuizSession must be used within QuizSessionProvider");
  }
  return context;
}
