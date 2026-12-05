import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/integrations/supabase/types";

// Exercise the deployed access boundary without any player session.
const publicClient = createClient<Database>(
  import.meta.env["VITE_SUPABASE_URL"],
  import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
  { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
);

describe("Player progress privacy", () => {
  it("denies anonymous direct reads of saved progress", async () => {
    const { data, error } = await publicClient.from("profiles").select("progress").limit(1);
    expect(data).toBeNull();
    expect(error?.code).toBe("42501");
  });

  it("publishes only the six leaderboard fields in highest-score order", async () => {
    const { data, error } = await publicClient.rpc("public_leaderboard");
    expect(error).toBeNull();
    expect(data).not.toBeNull();
    if (!data) throw new Error("Leaderboard unavailable");
    // Registered players already exist; this cannot pass vacuously.
    expect(data.length).toBeGreaterThan(0);
    for (const row of data) {
      expect(Object.keys(row).sort()).toEqual(["badges", "challenges_done", "display_name", "id", "missions_done", "xp"]);
    }
    expect(data.map((row) => row.xp)).toEqual(data.map((row) => row.xp).sort((a, b) => b - a));
  });
});