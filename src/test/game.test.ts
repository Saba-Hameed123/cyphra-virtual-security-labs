import { describe, expect, it } from "vitest";
import { execute, newShell, type Shell } from "@/game/terminal";
import { getNode, HOME } from "@/game/fs";
import { MISSIONS, CHALLENGES, type Task } from "@/game/missions";
import { isUnlocked, roomOpen, ROOMS } from "@/game/rooms";
import { SCENARIOS } from "@/game/scenarios";
import { awardObjectives, newProgress, rankFor, unlockHint, certificateUnlocked, checkAchievements, type Progress } from "@/game/progress";

function play(task: Task, cmds: string[], sh: Shell = newShell(task.id)) {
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
  m11: ["ip addr", "sudo grep FAILED /var/log/auth.log", "ss -tunap", "ufw deny from 185.220.101.7", "ufw deny out to 185.220.101.7", "ufw status", "netstat -tunap", "ping 10.0.0.1"],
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
  it("certificate only after all missions including attacker containment; achievements unlock", () => {
    let p = newProgress("t");
    for (const m of MISSIONS.slice(0, -1)) p = awardObjectives(p, m, m.objectives.map((o) => o.id)).p;
    expect(certificateUnlocked(p)).toBe(false);
    const last = MISSIONS[MISSIONS.length - 1];
    p = awardObjectives(p, last, last.objectives.map((o) => o.id)).p;
    expect(certificateUnlocked(p)).toBe(true);
    expect(checkAchievements(p).unlocked).toContain("complete");
  });
});

describe("attacker IP containment", () => {
  it("shows the local address separately from the attacker's foreign address", () => {
    const sh = newShell();
    expect(execute(sh, "ip addr").output).toContain("10.0.0.23/24");
    expect(execute(sh, "ip addr").output).not.toContain("185.220.101.7");
    expect(execute(sh, "sudo grep FAILED /var/log/auth.log").output).toContain("from 185.220.101.7");
    expect(execute(sh, "ss -tunap").output).toContain("185.220.101.7:6667");
  });
  it("blocks the attacker in both directions and verifies containment without killing a process", () => {
    const sh = newShell();
    execute(sh, "ufw deny from 185.220.101.7");
    execute(sh, "ufw deny out to 185.220.101.7");
    const status = execute(sh, "ufw status").output;
    expect(status).toContain("DENY IN");
    expect(status).toContain("DENY OUT");
    expect(execute(sh, "netstat -tunap").output).not.toContain("185.220.101.7");
    expect(execute(sh, "ss -tunap").output).not.toContain("185.220.101.7");
    expect(execute(sh, "ping 185.220.101.7").output).toContain("100% packet loss");
    expect(execute(sh, "ping 10.0.0.1").output).toContain("2 received, 0% packet loss");
    expect(sh.killed).not.toContain(4444);
    expect(newShell().firewall).toEqual({ inbound: [], outbound: [] });
  });
  it("does not validate the wrong IP, an echo of rules, or only one direction", () => {
    const task = MISSIONS.find((m) => m.id === "m11");
    if (!task) throw new Error("Missing attacker IP mission");
    const { done } = play(task, ["ufw deny from 10.0.0.23", "ufw deny out to 10.0.0.23", "echo 185.220.101.7 DENY IN DENY OUT", "ufw status"]);
    expect(done.has("m11o4")).toBe(false);
    expect(done.has("m11o5")).toBe(false);
    expect(done.has("m11o6")).toBe(false);
    expect(play(task, ["ufw deny from 185.220.101.7", "ufw status"]).done.has("m11o6")).toBe(false);
  });
  it("rejects invalid addresses and duplicate rules do not accumulate", () => {
    const sh = newShell();
    expect(execute(sh, "ufw deny from 999.1.2.3").records[0].ok).toBe(false);
    expect(execute(sh, "ufw deny from attacker").records[0].ok).toBe(false);
    execute(sh, "ufw deny from 185.220.101.7");
    execute(sh, "ufw deny from 185.220.101.7");
    expect(sh.firewall.inbound).toEqual(["185.220.101.7"]);
  });
});

describe("requested rules", () => {
  it("one recursive search never shows every flag; each flag exists only in its own task", () => {
    const learn = newShell();
    expect(execute(learn, "grep -r CYPHRA{ /").output).not.toContain("CYPHRA{");
    expect(execute(learn, 'find / -name "*flag*"').output).toBe("");
    const m10 = newShell("m10");
    const out = execute(m10, "grep -r CYPHRA{ /").output;
    expect(out).toContain("CYPHRA{linux_master_2026}");
    expect(out).not.toContain("hidden_hunter");
    expect(out).not.toContain("forensics_pro");
  });
  it("auth.log and shadow are admin-only: Permission denied without sudo, readable with sudo", () => {
    const sh = newShell();
    for (const f of ["/var/log/auth.log", "/etc/shadow"]) {
      const r = execute(sh, `cat ${f}`);
      expect(r.records[0].ok).toBe(false);
      expect(r.output).toContain("Permission denied");
      expect(execute(sh, `sudo cat ${f}`).records[0].ok).toBe(true);
    }
    expect(execute(sh, "grep FAILED /var/log/auth.log").output).toContain("Permission denied");
    expect(execute(sh, "cat /etc/passwd").records[0].ok).toBe(true);
  });
  it("blocking your own router or machine is refused, undone, and not counted", () => {
    const task = MISSIONS.find((m) => m.id === "m11")!;
    const sh = newShell("m11");
    const r = execute(sh, "ufw deny from 10.0.0.1");
    expect(r.output).toContain("router");
    expect(sh.firewall.inbound).toEqual([]);
    execute(sh, "ufw deny out to 10.0.0.23");
    expect(sh.firewall.outbound).toEqual([]);
    const { done } = play(task, ["ufw deny from 10.0.0.1", "ufw deny out to 10.0.0.1", "ufw status"]);
    expect(done.size).toBe(0);
  });
  it("optional steps finished after a mission add to that mission's score and total", () => {
    const m1 = MISSIONS[0];
    let p = awardObjectives(newProgress("t"), m1, ["m1o1", "m1o2", "m1o3", "m1o4"]).p;
    const before = p.done["m1"].score; const xp = p.xp;
    p = awardObjectives(p, m1, ["m1o5"]).p;
    expect(p.done["m1"].score).toBe(before + 20);
    expect(p.xp).toBe(xp + 20);
  });
  it("';' runs every command on the line, even after a failure", () => {
    const sh = newShell();
    const r = execute(sh, "cd logs; ls");
    expect(sh.cwd).toBe(HOME + "/logs");
    expect(r.output).toContain("app.log");
    expect(execute(sh, "cd nope; pwd").output).toContain(HOME + "/logs");
    expect(execute(sh, "cd nope && pwd").output).not.toContain(HOME + "/logs");
  });
  it("echo>'CYPHRA' gets a hint about where the text goes", () => {
    expect(execute(newShell(), "echo>'CYPHRA'").output).toContain("text goes before");
  });
  it("missions unlock in order and rooms open only after the previous room's missions", () => {
    let p = newProgress("t");
    expect(isUnlocked(p, MISSIONS[0])).toBe(true);
    expect(isUnlocked(p, MISSIONS[1])).toBe(false);
    expect(roomOpen(p, 1)).toBe(false);
    p = awardObjectives(p, MISSIONS[0], MISSIONS[0].objectives.map((o) => o.id)).p;
    expect(isUnlocked(p, MISSIONS[1])).toBe(true);
    expect(isUnlocked(p, MISSIONS[2])).toBe(false);
    expect(roomOpen(p, 1)).toBe(false); // Main Lab still has Mission 2 in progress
    p = awardObjectives(p, MISSIONS[1], MISSIONS[1].objectives.map((o) => o.id)).p;
    expect(roomOpen(p, 1)).toBe(true);
    expect(isUnlocked(p, MISSIONS[2])).toBe(true);
    expect(ROOMS.flatMap((r) => r.tasks).sort()).toEqual([...MISSIONS, ...CHALLENGES].map((t) => t.id).sort());
  });
  it("every mission and challenge has a scenario question with a valid answer", () => {
    for (const t of [...MISSIONS, ...CHALLENGES]) {
      const q = SCENARIOS[t.id];
      expect(q, t.id).toBeTruthy();
      expect(q.answer).toBeLessThan(q.options.length);
    }
  });
});
