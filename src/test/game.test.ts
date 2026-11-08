import { describe, expect, it } from "vitest";
import { execute, newShell, type Shell } from "@/game/terminal";
import { getNode, HOME } from "@/game/fs";
import { MISSIONS, CHALLENGES, type Task } from "@/game/missions";
import { awardObjectives, newProgress, rankFor, unlockHint, certificateUnlocked, checkAchievements, type Progress } from "@/game/progress";

function play(task: Task, cmds: string[], sh: Shell = newShell()) {
  const done = new Set<string>();
  for (const c of cmds) {
    const { records } = execute(sh, c);
    for (const o of task.objectives) if (!done.has(o.id) && records.some((r) => o.check(r, sh))) done.add(o.id);
  }
  return { done, sh };
}
const required = (t: Task) => t.objectives.filter((o) => !o.optional).map((o) => o.id);

const SOLUTIONS: Record<string, string[]> = {
  m1: ["pwd", "ls", "ls -la", "whoami", "cat .welcome"],
  m2: ["cd documents", "cd reports", "pwd", "ls", "cd"],
  m3: ["mkdir ~/project", "touch ~/project/notes.txt", 'echo "CYPHRA rocks" > ~/project/readme.txt'],
  m4: ["cd ~/investigation", "cat report.txt", "head evidence.log", "tail evidence.log", "file report.txt", "cat .hidden_clue"],
  m5: ["cd ~/workspace", "cp draft.txt backup/", "mv draft.txt final.txt", "rm temp.tmp", "rmdir old_empty"],
  m6: ["cd ~/secure", "ls -l", "chmod +x script.sh", "chmod 600 private.key"],
  m7: ['find ~ -name "*.log"', "grep SUSPICIOUS ~/logs/app.log", "grep SUSPICIOUS ~/logs/app.log | wc -l", "sort ~/logs/users.txt"],
  m8: ["ps", "top", "who", "id", "history", "kill 1337"],
  m9: ["ip addr", "ping 10.0.0.1", "ss -tunap", "netstat -tunap", "netstat -tunap | grep 4444"],
  m10: ["cat /var/log/final/breach.log", "ls -la /opt/vault", "cat /opt/vault/.core/flag.txt", "submit CYPHRA{linux_master_2026}"],
  c1: ["grep FAILED /challenges/logs/auth.log", "grep FAILED /challenges/logs/auth.log | wc -l", "submit CYPHRA{185.220.101.7}"],
  c2: ['find /challenges/hidden -name ".flag"', "cat /challenges/hidden/.deep/.deeper/.flag", "submit CYPHRA{hidden_hunter}"],
  c3: ["ls -l /challenges/perms", "chmod 600 /challenges/perms/passwords.db", "chmod 755 /challenges/perms/run.sh"],
  c4: ["netstat -tunap", "kill 4444", "netstat"],
  c5: ["cat /challenges/evidence/case.txt", "cat /challenges/evidence/timeline.csv", "grep -r CYPHRA /challenges/evidence", "submit CYPHRA{forensics_pro}"],
  c6: ["cat /challenges/passwords/users.csv", "cut -d , -f 1 /challenges/passwords/users.csv", "echo bob > ~/weak.txt && echo carol >> ~/weak.txt && echo eve >> ~/weak.txt"],
  c7: ["ps", "kill 1337 && kill 4444"],
};

describe("terminal & filesystem", () => {
  it("navigates, creates, redirects, pipes", () => {
    const sh = newShell();
    expect(execute(sh, "pwd").output).toBe(HOME);
    execute(sh, "mkdir a && cd a && echo hi > f.txt && echo yo >> f.txt");
    expect(getNode(sh.fs, HOME + "/a/f.txt")?.content).toBe("hi\nyo");
    expect(execute(sh, "cat f.txt | wc -l").output).toBe("2");
    expect(execute(sh, "ls -a ~").output).toContain(".welcome");
    expect(execute(sh, "ls ~").output).not.toContain(".welcome");
    expect(execute(sh, "nope").records[0].ok).toBe(false);
    expect(execute(sh, "rmdir ~/workspace").output).toContain("not empty");
  });
});

describe("mission validation", () => {
  for (const t of [...MISSIONS, ...CHALLENGES]) {
    it(`${t.id} completes with the right commands`, () => {
      const { done } = play(t, SOLUTIONS[t.id]);
      for (const id of required(t)) expect(done.has(id), id).toBe(true);
    });
    it(`${t.id} is not completed by just opening it or running help`, () => {
      const { done } = play(t, ["help", "echo hello"]);
      expect(required(t).every((id) => done.has(id))).toBe(false);
    });
  }
  it("wrong flag does not complete the final mission", () => {
    const { done } = play(MISSIONS[9]!, ["submit CYPHRA{fake}"]);
    expect(done.has("m10o4")).toBe(false);
  });
});

describe("xp, hints, ranks", () => {
  const m1 = MISSIONS[0]!;
  it("awards objective XP once and mission bonus with no-hint bonus", () => {
    let p: Progress = newProgress("t");
    p = awardObjectives(p, m1, ["m1o1"]).p;
    expect(p.xp).toBe(10);
    p = awardObjectives(p, m1, ["m1o1"]).p;
    expect(p.xp).toBe(10);
    p = awardObjectives(p, m1, ["m1o2", "m1o3", "m1o4"]).p;
    expect(p.xp).toBe(40 + 100 + 25);
  });
  it("hints: L1 free, L2 -5, L3 -15, charged once, never negative, removes bonus", () => {
    let p: Progress = { ...newProgress("t"), xp: 12 };
    p = unlockHint(p, "m1").p; expect(p.xp).toBe(12);
    p = unlockHint(p, "m1").p; expect(p.xp).toBe(7);
    p = unlockHint(p, "m1").p; expect(p.xp).toBe(0);
    p = unlockHint(p, "m1").p; expect(p.xp).toBe(0);
    p = awardObjectives(p, m1, ["m1o1", "m1o2", "m1o3", "m1o4"]).p;
    expect(p.xp).toBe(40 + 100);
  });
  it("ranks", () => {
    expect(rankFor(199).name).toBe("Script Rookie");
    expect(rankFor(200).name).toBe("Terminal Explorer");
    expect(rankFor(899).name).toBe("Linux Operator");
    expect(rankFor(1400).name).toBe("System Specialist");
    expect(rankFor(2000).name).toBe("CYPHRA Elite");
  });
  it("certificate only after all 10 missions; achievements unlock", () => {
    let p = newProgress("t");
    for (const m of MISSIONS.slice(0, 9)) p = awardObjectives(p, m, m.objectives.map((o) => o.id)).p;
    expect(certificateUnlocked(p)).toBe(false);
    p = awardObjectives(p, MISSIONS[9]!, MISSIONS[9]!.objectives.map((o) => o.id)).p;
    expect(certificateUnlocked(p)).toBe(true);
    expect(checkAchievements(p).unlocked).toContain("complete");
  });
});
