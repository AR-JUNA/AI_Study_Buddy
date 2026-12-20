import { describe, expect, it, vi } from "vitest";
import { createQuizSessionRegistry } from "./quizSession";

describe("quiz session navigation registry", () => {
  it("blocks navigation and forwards the requested destination while active", () => {
    const registry = createQuizSessionRegistry();
    const onRequestStop = vi.fn();

    expect(registry.requestNavigation("/assistant")).toBe(false);
    expect(registry.register(42, onRequestStop)).toBeTypeOf("function");
    expect(registry.activeQuizId).toBe(42);

    expect(registry.requestNavigation("/planner")).toBe(true);
    expect(onRequestStop).toHaveBeenCalledWith("/planner");
  });

  it("allows navigation after the active quiz unregisters", () => {
    const registry = createQuizSessionRegistry();
    const unregister = registry.register(42, vi.fn());

    unregister();

    expect(registry.activeQuizId).toBeNull();
    expect(registry.requestNavigation("/materials")).toBe(false);
  });

  it("does not let an older cleanup remove a newer active quiz session", () => {
    const registry = createQuizSessionRegistry();
    const oldUnregister = registry.register(42, vi.fn());
    registry.register(43, vi.fn());

    oldUnregister();

    expect(registry.activeQuizId).toBe(43);
  });
});
