// Pure room layout data + progression gates (no rendering).
import { CHALLENGES, MISSIONS, type Task } from "./missions";
import type { Progress } from "./progress";

/** Rooms in walking order; each holds its missions then one challenge. Play follows SEQUENCE strictly. */
export const ROOMS: { name: string; color: string; tasks: string[] }[] = [
  { name: "Main Cyber Lab", color: "#00E5FF", tasks: ["m1", "m2", "c2"] },
  { name: "Linux Training Room", color: "#00FF9C", tasks: ["m3", "m4", "m5", "c1"] },
  { name: "Server Room", color: "#8B5CF6", tasks: ["m6", "c3"] },
  { name: "Digital Forensics Room", color: "#00E5FF", tasks: ["m7", "c5"] },
  { name: "Network Operations Center", color: "#2563EB", tasks: ["m8", "m9", "c4"] },
  { name: "Advanced Cybersecurity Lab", color: "#00FF9C", tasks: ["m11", "c6"] },
  { name: "Final Mission Room", color: "#8B5CF6", tasks: ["c7", "m10"] },
];
export const SEQUENCE = ROOMS.flatMap((r) => r.tasks);

type P = Pick<Progress, "done"> | null | undefined;
const label = (t: Task) => `${t.kind === "mission" ? "Mission" : "Challenge"} ${t.index} (${t.title})`;

export const roomOf = (taskId: string) => ROOMS.findIndex((r) => r.tasks.includes(taskId));
export const roomDone = (p: P, i: number) => !!ROOMS[i]?.tasks.every((id) => p?.done[id]);
/** A door opens only when every mission and challenge in the room before it is complete. */
export const roomOpen = (p: P, i: number) => i <= 0 || roomDone(p, i - 1);
export const allDone = (p: P) => SEQUENCE.every((id) => p?.done[id]);

const prevOf = (task: Task) => { const i = SEQUENCE.indexOf(task.id); return i > 0 ? [...MISSIONS, ...CHALLENGES].find((t) => t.id === SEQUENCE[i - 1]) : undefined; };

/** Every task unlocks once the one before it in SEQUENCE is complete. */
export function isUnlocked(p: P, task: Task): boolean { const prev = prevOf(task); return !prev || !!p?.done[prev.id]; }

export function lockReason(p: P, task: Task): string | null {
  if (isUnlocked(p, task)) return null;
  return `Finish ${label(prevOf(task)!)} first`;
}

export const nextTask = (p: P) => { const id = SEQUENCE.find((t) => !p?.done[t]); return id ? [...MISSIONS, ...CHALLENGES].find((t) => t.id === id) : undefined; };
