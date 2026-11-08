import { create } from "zustand";
import { ACHIEVEMENTS, awardObjectives, checkAchievements, newProgress, rankFor, unlockHint, type Progress } from "./progress";
import { taskById } from "./missions";
import { sfx } from "./audio";

export type Settings = { sound: boolean; mouseSens: number; moveSpeed: number; quality: "low" | "high" };
export type Toast = { id: number; text: string; kind: "xp" | "loss" | "ach" | "rank" | "info" };
export type Screen = "menu" | "lab" | "dashboard" | "missions" | "challenges" | "library" | "achievements" | "leaderboard" | "settings" | "about" | "certificate" | "learn";

const KEY = "cyphra.progress.v1";
const SKEY = "cyphra.settings.v1";

const load = <T,>(k: string): T | null => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch { return null; } };

type State = {
  progress: Progress | null;
  settings: Settings;
  screen: Screen;
  toasts: Toast[];
  terminal: { open: boolean; taskId: string | null; learn: boolean; prefill?: string };
  hydrated: boolean;
  hydrate: () => void;
  go: (s: Screen) => void;
  newGame: (name: string) => void;
  reset: () => void;
  save: (p: Progress) => void;
  toast: (text: string, kind?: Toast["kind"]) => void;
  openTerminal: (taskId: string | null, opts?: { learn?: boolean; prefill?: string }) => void;
  closeTerminal: () => void;
  completeObjectives: (taskId: string, ids: string[]) => void;
  countCommand: () => void;
  takeHint: (taskId: string) => number;
  setSettings: (s: Partial<Settings>) => void;
  toggleFav: (cmd: string) => void;
};

export const useGame = create<State>((set, get) => ({
  progress: null,
  settings: { sound: true, mouseSens: 1, moveSpeed: 1, quality: "high" },
  screen: "menu",
  toasts: [],
  terminal: { open: false, taskId: null, learn: false },
  hydrated: false,
  hydrate: () => set({ progress: load<Progress>(KEY), settings: { ...get().settings, ...(load<Settings>(SKEY) ?? {}) }, hydrated: true }),
  go: (screen) => set({ screen }),
  newGame: (name) => { const p = newProgress(name || "Operator"); get().save(p); set({ screen: "lab" }); },
  reset: () => { localStorage.removeItem(KEY); set({ progress: null, screen: "menu" }); },
  save: (p) => { localStorage.setItem(KEY, JSON.stringify(p)); set({ progress: p }); },
  toast: (text, kind = "info") => {
    const id = Math.random();
    set({ toasts: [...get().toasts, { id, text, kind }] });
    setTimeout(() => set({ toasts: get().toasts.filter((t) => t.id !== id) }), 3800);
  },
  openTerminal: (taskId, opts) => { set({ terminal: { open: true, taskId, learn: !!opts?.learn, prefill: opts?.prefill } }); if (taskId && get().progress) get().save({ ...get().progress!, lastTask: taskId }); sfx("open"); },
  closeTerminal: () => set({ terminal: { ...get().terminal, open: false } }),
  countCommand: () => { const p = get().progress; if (!p) return; const r = checkAchievements({ ...p, commandsRun: p.commandsRun + 1 }); get().save(r.p); r.unlocked.forEach(announceAch); },
  completeObjectives: (taskId, ids) => {
    const p = get().progress; const task = taskById(taskId); if (!p || !task) return;
    const before = rankFor(p.xp).index;
    const res = awardObjectives(p, task, ids);
    const ach = checkAchievements(res.p);
    get().save(ach.p);
    res.rewards.forEach((r) => get().toast(`+${r.xp} XP · ${r.text}`, "xp"));
    if (res.rewards.length) sfx(res.taskDone ? "complete" : "xp");
    ach.unlocked.forEach(announceAch);
    const after = rankFor(ach.p.xp);
    if (after.index > before) { get().toast(`Rank up: ${after.name}`, "rank"); sfx("rank"); }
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

function announceAch(id: string) {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (a) { useGame.getState().toast(`Achievement unlocked: ${a.name}`, "ach"); sfx("ach"); }
}
