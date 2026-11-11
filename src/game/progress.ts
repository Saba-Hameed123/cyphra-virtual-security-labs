// Pure XP / rank / hint / achievement rules.
import { CHALLENGES, MISSIONS, type Task, type Tier } from "./missions";

export const XP = { basic: 10, intermediate: 20, advanced: 30, mission: 100, challenge: 150, flag: 50, noHint: 25, optional: 20 } as const;
export const HINT_COST = [0, 5, 15] as const;

export const RANKS = [
  { name: "Script Rookie", min: 0 },
  { name: "Terminal Explorer", min: 200 },
  { name: "Linux Operator", min: 500 },
  { name: "Cyber Investigator", min: 900 },
  { name: "System Specialist", min: 1400 },
  { name: "CYPHRA Elite", min: 2000 },
];
export function rankFor(xp: number) {
  let i = 0;
  RANKS.forEach((r, j) => { if (xp >= r.min) i = j; });
  const next = RANKS[i + 1];
  return { ...RANKS[i], index: i, next, toNext: next ? next.min - xp : 0, pct: next ? (xp - RANKS[i].min) / (next.min - RANKS[i].min) : 1 };
}

export type Progress = {
  name: string;
  created: number;
  xp: number;
  doneObjectives: string[];
  done: Record<string, { score: number; hints: number; at: number }>;
  hints: Record<string, number>; // highest unlocked hint level per task (0..3)
  achievements: Record<string, number>;
  favorites: string[];
  recent: { text: string; xp: number; at: number }[];
  commandsRun: number;
  lastTask?: string;
  certId?: string;
  tutorialDone?: boolean;
  /** Chosen option per scenario question (task id → option index). */
  quiz?: Record<string, number>;
};

/** Public leaderboard summary derived from progress (never trusted from elsewhere). */
export const summary = (p: Progress) => ({
  xp: Math.max(0, Math.round(p.xp)),
  missions_done: MISSIONS.filter((m) => p.done[m.id]).length,
  challenges_done: CHALLENGES.filter((c) => p.done[c.id]).length,
  badges: ACHIEVEMENTS.filter((a) => p.achievements[a.id]).length,
});

export const newProgress = (name = "Operator"): Progress => ({
  name, created: Date.now(), xp: 0, doneObjectives: [], done: {}, hints: {}, achievements: {}, favorites: [], recent: [], commandsRun: 0,
});

export const tierXP = (t: Tier) => XP[t];

export type Reward = { text: string; xp: number };

/** Apply objective completions; returns new progress and rewards. Idempotent per objective. */
export function awardObjectives(p: Progress, task: Task, completedIds: string[]): { p: Progress; rewards: Reward[]; taskDone: boolean } {
  const rewards: Reward[] = [];
  const next: Progress = { ...p, doneObjectives: [...p.doneObjectives], done: { ...p.done } };
  for (const id of completedIds) {
    if (next.doneObjectives.includes(id)) continue;
    const o = task.objectives.find((x) => x.id === id);
    if (!o) continue;
    next.doneObjectives.push(id);
    const amt = o.optional ? XP.optional : tierXP(o.tier);
    rewards.push({ text: `Objective: ${o.text}`, xp: amt });
    // Optional objectives finished after the mission still count toward that mission's score.
    if (next.done[task.id]) next.done[task.id] = { ...next.done[task.id], score: next.done[task.id].score + amt };
  }
  let taskDone = false;
  const required = task.objectives.filter((o) => !o.optional);
  if (!next.done[task.id] && required.every((o) => next.doneObjectives.includes(o.id))) {
    taskDone = true;
    const used = next.hints[task.id] ?? 0;
    rewards.push({ text: `${task.kind === "mission" ? "Mission" : "Challenge"} complete: ${task.title}`, xp: task.kind === "mission" ? XP.mission : XP.challenge });
    if (task.flag) rewards.push({ text: "Hidden flag captured", xp: XP.flag });
    if (used === 0) rewards.push({ text: "No-hint bonus", xp: XP.noHint });
    const objXP = task.objectives.filter((o) => next.doneObjectives.includes(o.id)).reduce((s, o) => s + (o.optional ? XP.optional : tierXP(o.tier)), 0);
    next.done[task.id] = { score: objXP + rewards.slice(-3).reduce((s, r) => s + (r.text.startsWith("Objective") ? 0 : r.xp), 0), hints: used, at: Date.now() };
  }
  const gained = rewards.reduce((s, r) => s + r.xp, 0);
  next.xp = p.xp + gained;
  next.recent = [...rewards.map((r) => ({ ...r, at: Date.now() })), ...p.recent].slice(0, 12);
  return { p: next, rewards, taskDone };
}

/** Unlock the next hint level. Charges once per level; XP floors at 0. */
export function unlockHint(p: Progress, taskId: string): { p: Progress; level: number; cost: number } {
  const cur = p.hints[taskId] ?? 0;
  if (cur >= 3) return { p, level: 3, cost: 0 };
  const level = cur + 1;
  const cost = Math.min(HINT_COST[level - 1], p.xp);
  return {
    p: { ...p, xp: p.xp - cost, hints: { ...p.hints, [taskId]: level }, recent: cost ? [{ text: `Hint level ${level}`, xp: -cost, at: Date.now() }, ...p.recent].slice(0, 12) : p.recent },
    level, cost,
  };
}

export const ACHIEVEMENTS: { id: string; name: string; icon: string; desc: string; test: (p: Progress) => boolean }[] = [
  { id: "first", name: "First Command", icon: "Terminal", desc: "Run your first command in a mission", test: (p) => p.commandsRun >= 1 },
  { id: "explorer", name: "Terminal Explorer", icon: "Compass", desc: "Reach the Terminal Explorer rank (200 XP)", test: (p) => p.xp >= 200 },
  { id: "dirmaster", name: "Directory Master", icon: "FolderTree", desc: "Complete Directory Explorer", test: (p) => !!p.done["m2"] },
  { id: "filedet", name: "File Detective", icon: "FileSearch", desc: "Complete File Investigator", test: (p) => !!p.done["m4"] },
  { id: "perm", name: "Permission Expert", icon: "ShieldCheck", desc: "Complete Permission Control and Permission Investigation", test: (p) => !!p.done["m6"] && !!p.done["c3"] },
  { id: "operator", name: "Linux Operator", icon: "Cpu", desc: "Reach Linux Operator rank (500 XP)", test: (p) => p.xp >= 500 },
  { id: "net", name: "Network Investigator", icon: "Network", desc: "Complete Network Investigation", test: (p) => !!p.done["m9"] },
  { id: "forensics", name: "Digital Forensics Expert", icon: "Fingerprint", desc: "Complete the Digital Forensics challenge", test: (p) => !!p.done["c5"] },
  { id: "flag", name: "Flag Hunter", icon: "Flag", desc: "Capture 3 hidden flags", test: (p) => ["m10", "c2", "c5"].filter((k) => p.done[k]).length >= 3 },
  { id: "complete", name: "Mission Complete", icon: "Award", desc: `Complete all ${MISSIONS.length} main missions`, test: (p) => MISSIONS.every((m) => p.done[m.id]) },
  { id: "legend", name: "CYPHRA Legend", icon: "Crown", desc: "Complete every mission and challenge", test: (p) => [...MISSIONS, ...CHALLENGES].every((m) => p.done[m.id]) },
];

export function checkAchievements(p: Progress): { p: Progress; unlocked: string[] } {
  const unlocked = ACHIEVEMENTS.filter((a) => !p.achievements[a.id] && a.test(p)).map((a) => a.id);
  if (!unlocked.length) return { p, unlocked };
  const ach = { ...p.achievements };
  unlocked.forEach((id) => (ach[id] = Date.now()));
  return { p: { ...p, achievements: ach }, unlocked };
}

export const certificateUnlocked = (p: Progress) => MISSIONS.every((m) => p.done[m.id]);
