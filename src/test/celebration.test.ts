import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/game/audio", () => ({ sfx: () => {} }));
import { useGame } from "@/game/store";

describe("mission complete screen", () => {
  it("stays until dismissed and queues rank-up behind it", () => {
    vi.useFakeTimers();
    const g = useGame.getState();
    g.celebrate({ kind: "mission", title: "MISSION 1 COMPLETED", sub: "Welcome to Linux", score: 165 });
    g.celebrate({ kind: "rank", title: "RANK UP", sub: "Terminal Explorer" });
    vi.advanceTimersByTime(10000);
    expect(useGame.getState().celebration?.title).toBe("MISSION 1 COMPLETED");
    useGame.getState().dismissCelebration();
    expect(useGame.getState().celebration?.title).toBe("RANK UP");
    vi.advanceTimersByTime(3000);
    expect(useGame.getState().celebration).toBeNull();
    vi.useRealTimers();
  });
});
