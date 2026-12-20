import { afterEach, describe, expect, it, vi } from "vitest";
import { scrollToQuizResults } from "./quizResults";

describe("quiz result scroll", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns learners to the top of the submitted results", () => {
    const scrollTo = vi.fn();
    vi.stubGlobal("window", { scrollTo });

    scrollToQuizResults();

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
  });
});
