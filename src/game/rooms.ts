// Pure room layout data + progression gates (no rendering).
import { CHALLENGES, MISSIONS, type Task } from "./missions";
import type { Progress } from "./progress";

/** Rooms in walking order. A room opens once `opensAfter` mission is complete. */
export const ROOMS: { name: string; color: string; tasks: string[]; opensAfter: string | null }[] = [
  { name: "Main Cyber Lab", color: "#00E5FF", tasks: ["m1", "m2"], opensAfter: null },
  { name: "Linux Training Room", color: "#00FF9C", tasks: ["m3", "m4", "m5"], opensAfter: "m2" },
  { name: "Server Room", color: "#8B5CF6", tasks: ["m6", "c3", "c7"], opensAfter: "m5" },
  { name: "Digital Forensics Room", color: "#00E5FF", tasks: ["m7", "c5"], opensAfter: "m6" },
  { name: "Network Operations Center", color: "#2563EB", tasks: ["m8", "m9", "m11", "c4"], opensAfter: "m7" },
  { name: "Advanced Cybersecurity Lab", color: "#00FF9C", tasks: ["c1", "c2", "c6"], opensAfter: "m9" },
  { name: "Final Mission Room", color: "#8B5CF6", tasks: ["m10"], opensAfter: "m9" },
];

type P = Pick<Progress, "done"> | null | undefined;

export const roomOf = (taskId: string) => ROOMS.findIndex((r) => r.tasks.includes(taskId));
export const roomOpen = (p: P, i: number) => { const g = ROOMS[i]?.opensAfter; return !g || !!p?.done[g]; };

/** Missions unlock strictly in order; a challenge unlocks when its room is open. */
export function isUnlocked(p: P, task: Task): boolean {
  if (task.kind === "mission") {
    const prev = MISSIONS.find((m) => m.index === task.index - 1);
    return !prev || !!p?.done[prev.id];
  }
  return roomOpen(p, roomOf(task.id));
}

export function lockReason(p: P, task: Task): string | null {
  if (isUnlocked(p, task)) return null;
  if (task.kind === "mission") { const prev = MISSIONS.find((m) => m.index === task.index - 1)!; return `Finish Mission ${prev.index} (${prev.title}) first`; }
  const gate = MISSIONS.find((m) => m.id === ROOMS[roomOf(task.id)].opensAfter)!;
  return `Opens after Mission ${gate.index} (${gate.title})`;
}

export const nextTask = (p: P) => MISSIONS.find((m) => !p?.done[m.id]) ?? CHALLENGES.find((c) => !p?.done[c.id] && isUnlocked(p, c));
