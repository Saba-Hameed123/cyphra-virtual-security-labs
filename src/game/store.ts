import { create } from "zustand";
import { ACHIEVEMENTS, awardObjectives, checkAchievements, newProgress, rankFor, summary, unlockHint, type Progress } from "./progress";
import { taskById } from "./missions";
import { allDone, lockReason } from "./rooms";
import { sfx } from "./audio";
import { supabase } from "@/integrations/supabase/client";

export type Settings = { sound: boolean; mouseSens: number; moveSpeed: number; quality: "low" | "high" };
export type Toast = { id: number; text: string; kind: "xp" | "loss" | "ach" | "rank" | "info" };
export type Celebration = { id: number; kind: "mission" | "rank" | "badge" | "final"; title: string; sub: string; score?: number };
export type Screen = "menu" | "lab" | "dashboard" | "missions" | "challenges" | "library" | "achievements" | "leaderboard" | "settings" | "about" | "certificate" | "learn";
export type Account = { id: string; name: string };

const LEGACY_KEY = "cyphra.progress.v1";
const pkey = (uid: string) => `cyphra.progress.v2.${uid}`;
const SKEY = "cyphra.settings.v1";

const load = <T,>(k: string): T | null => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch { return null; } };
const isProgress = (v: unknown): v is Progress => !!v && typeof v === "object" && typeof (v as Progress).xp === "number" && Array.isArray((v as Progress).doneObjectives);

let syncTimer: ReturnType<typeof setTimeout> | undefined;

type State = {
  account: Account | null;
  authReady: boolean;
  syncState: "idle" | "saving" | "saved" | "error";
  progress: Progress | null;
  settings: Settings;
  screen: Screen;
  toasts: Toast[];
  celebration: Celebration | null;
  celebrationQueue: Omit<Celebration, "id">[];
  /** Which tab the sign-in screen opens on after signing out (New Player vs Switch Player). */
  authMode: "register" | "signin";
  terminal: { open: boolean; taskId: string | null; learn: boolean; review: boolean; prefill?: string };
  hydrated: boolean;
  hydrate: () => void;
  signIn: (account: Account) => Promise<void>;
  signOut: () => Promise<void>;
  rename: (name: string) => Promise<string | null>;
  go: (s: Screen) => void;
  reset: () => void;
  save: (p: Progress) => void;
  syncNow: () => Promise<void>;
  toast: (text: string, kind?: Toast["kind"]) => void;
  celebrate: (c: Omit<Celebration, "id">) => void;
  dismissCelebration: () => void;
  leaveForAuth: (mode: "register" | "signin") => Promise<void>;
  openTerminal: (taskId: string | null, opts?: { learn?: boolean; review?: boolean; prefill?: string }) => void;
  closeTerminal: () => void;
  completeObjectives: (taskId: string, ids: string[]) => void;
  countCommand: () => void;
  takeHint: (taskId: string) => number;
  setSettings: (s: Partial<Settings>) => void;
  toggleFav: (cmd: string) => void;
};

export const useGame = create<State>((set, get) => ({
  account: null,
  authReady: false,
  syncState: "idle",
  progress: null,
  settings: { sound: true, mouseSens: 1, moveSpeed: 1, quality: "high" },
  screen: "menu",
  toasts: [],
  celebration: null,
  celebrationQueue: [],
  authMode: "register",
  terminal: { open: false, taskId: null, learn: false, review: false },
  hydrated: false,
  hydrate: () => {
    const touch = window.matchMedia("(pointer: coarse)").matches;
    set({ settings: { ...get().settings, ...(touch ? { quality: "low" as const } : {}), ...(load<Settings>(SKEY) ?? {}) }, hydrated: true });
  },
  /** Load this account's progress: online copy first, then this device's copy, then a legacy local save. */
  signIn: async (account) => {
    set({ account });
    const { data } = await supabase.from("profiles").select("display_name, progress").eq("id", account.id).maybeSingle();
    const name = data?.display_name || account.name;
    const online = isProgress(data?.progress) ? data.progress : null;
    const device = load<Progress>(pkey(account.id));
    const legacy = load<Progress>(LEGACY_KEY);
    let p = online ?? device ?? (legacy ? { ...legacy, name } : null) ?? newProgress(name);
    if (online && device && device.xp > online.xp) p = device; // newer offline play on this device
    p = { ...p, name };
    if (legacy) localStorage.removeItem(LEGACY_KEY);
    set({ account: { ...account, name } });
    get().save(p);
    await get().syncNow();
    // One person per account: signing in here ends the account's sessions on every other device.
    await supabase.auth.signOut({ scope: "others" }).catch(() => {});
  },
  rename: async (raw) => {
    const name = raw.trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 32) return "Name must be 2–32 characters.";
    const { account, progress } = get(); if (!account || !progress) return "Not signed in.";
    set({ account: { ...account, name } });
    get().save({ ...progress, name });
    await supabase.auth.updateUser({ data: { display_name: name } }).catch(() => {});
    await get().syncNow();
    return get().syncState === "error" ? "Saved on this device; online save failed." : null;
  },
  leaveForAuth: async (mode) => { set({ authMode: mode }); await get().signOut(); },
  signOut: async () => {
    await get().syncNow();
    await supabase.auth.signOut();
    set({ account: null, progress: null, screen: "menu", terminal: { ...get().terminal, open: false } });
  },
  go: (screen) => set({ screen }),
  reset: () => { const a = get().account; if (!a) return; get().save(newProgress(a.name)); set({ screen: "menu" }); },
  /** Every save re-checks badges, so they unlock the moment they're earned. */
  save: (p) => {
    const { p: next, unlocked } = checkAchievements(p);
    const a = get().account;
    if (a) localStorage.setItem(pkey(a.id), JSON.stringify(next));
    set({ progress: next });
    unlocked.forEach(announceAch);
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { void get().syncNow(); }, 1200);
  },
  syncNow: async () => {
    clearTimeout(syncTimer);
    const { account, progress } = get();
    if (!account || !progress) return;
    set({ syncState: "saving" });
    const { error } = await supabase.from("profiles")
      .update({ ...summary(progress), display_name: account.name, progress: progress as never, updated_at: new Date().toISOString() })
      .eq("id", account.id);
    set({ syncState: error ? "error" : "saved" });
  },
  toast: (text, kind = "info") => {
    const id = Math.random();
    set({ toasts: [...get().toasts, { id, text, kind }] });
    setTimeout(() => set({ toasts: get().toasts.filter((t) => t.id !== id) }), 3800);
  },
  /** Mission-complete screens stay until the player dismisses them; rank/badge pop-ups queue behind them. */
  celebrate: (c) => {
    const cur = get().celebration;
    if ((cur?.kind === "mission" || cur?.kind === "final") && c.kind !== "mission") { set({ celebrationQueue: [...get().celebrationQueue, c] }); return; }
    showCelebration(c);
  },
  dismissCelebration: () => {
    const [next, ...rest] = get().celebrationQueue;
    set({ celebration: null, celebrationQueue: rest });
    if (next) showCelebration(next);
  },
  openTerminal: (taskId, opts) => {
    const task = taskId ? taskById(taskId) : null;
    const reason = task && !opts?.learn ? lockReason(get().progress, task) : null;
    if (reason) { get().toast(`🔒 ${reason}`, "info"); sfx("bad"); return; }
    set({ terminal: { open: true, taskId, learn: !!opts?.learn, review: !!opts?.review, prefill: opts?.prefill } });
    if (taskId && get().progress && !opts?.learn) get().save({ ...get().progress!, lastTask: taskId });
    sfx("open");
  },
  closeTerminal: () => set({ terminal: { ...get().terminal, open: false } }),
  countCommand: () => { const p = get().progress; if (!p) return; get().save({ ...p, commandsRun: p.commandsRun + 1 }); },
  completeObjectives: (taskId, ids) => {
    const p = get().progress; const task = taskById(taskId); if (!p || !task) return;
    const before = rankFor(p.xp).index;
    const res = awardObjectives(p, task, ids);
    get().save(res.p);
    res.rewards.forEach((r) => get().toast(`+${r.xp} XP · ${r.text}`, "xp"));
    if (res.rewards.length) sfx(res.taskDone ? "complete" : "xp");
    if (res.taskDone) {
      const label = task.kind === "mission" ? "MISSION" : "CHALLENGE";
      get().celebrate({ kind: "mission", title: `${label} ${task.index} COMPLETED`, sub: task.title, score: res.p.done[task.id]?.score ?? 0 });
      if (allDone(res.p)) get().celebrate({ kind: "final", title: "CONGRATULATIONS", sub: "You completed every CYPHRA mission and challenge" });
    }
    const after = rankFor(res.p.xp);
    if (after.index > before) {
      get().toast(`Rank up: ${after.name}`, "rank");
      get().celebrate({ kind: "rank", title: "RANK UP", sub: after.name });
    }
  },
  takeHint: (taskId) => {
    const p = get().progress; if (!p) return 0;
    const r = unlockHint(p, taskId); get().save(r.p);
    if (r.cost) { get().toast(`-${r.cost} XP · Hint level ${r.level}`, "loss"); sfx("bad"); }
    return r.level;
  },
  setSettings: (s) => { const n = { ...get().settings, ...s }; localStorage.setItem(SKEY, JSON.stringify(n)); set({ settings: n }); },
  toggleFav: (cmd) => { const p = get().progress; if (!p) return; get().save({ ...p, favorites: p.favorites.includes(cmd) ? p.favorites.filter((c) => c !== cmd) : [...p.favorites, cmd] }); },
}));

function showCelebration(c: Omit<Celebration, "id">) {
  const id = Math.random();
  useGame.setState({ celebration: { ...c, id } });
  if (c.kind === "rank") sfx("rank");
  if (c.kind === "rank" || c.kind === "badge") setTimeout(() => { if (useGame.getState().celebration?.id === id) useGame.getState().dismissCelebration(); }, 2800);
}

function announceAch(id: string) {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a) return;
  const g = useGame.getState();
  g.toast(`Badge earned: ${a.name}`, "ach"); sfx("ach");
  if (!g.celebration || g.celebration.kind === "mission" || g.celebration.kind === "final") g.celebrate({ kind: "badge", title: "BADGE EARNED", sub: a.name });
}
