// Exact answer for each objective, so hints target the step the player is stuck on.
export const OBJECTIVE_ANSWERS: Record<string, string> = {
  m1o1: "pwd", m1o2: "ls", m1o3: "ls -la", m1o4: "whoami", m1o5: "cat .welcome",
  m2o1: "cd documents", m2o2: "cd reports", m2o3: "pwd", m2o4: "ls", m2o5: "cd",
  m3o1: "mkdir ~/project", m3o2: "touch ~/project/notes.txt", m3o3: "echo \"CYPHRA rocks\" > ~/project/readme.txt",
  m4o1: "cd ~/investigation; cat report.txt", m4o2: "head evidence.log", m4o3: "tail evidence.log", m4o4: "file report.txt", m4o5: "ls -a; cat .hidden_clue",
  m5o1: "cd ~/workspace; cp draft.txt backup/", m5o2: "mv draft.txt final.txt", m5o3: "rm temp.tmp", m5o4: "rmdir old_empty",
  m6o1: "cd ~/secure; ls -l", m6o2: "chmod +x script.sh", m6o3: "chmod 600 private.key",
  m7o1: "find ~ -name \"*.log\"", m7o2: "grep SUSPICIOUS ~/logs/app.log", m7o3: "grep SUSPICIOUS ~/logs/app.log | wc -l", m7o4: "sort ~/logs/users.txt",
  m8o1: "ps", m8o2: "top", m8o3: "who", m8o4: "id", m8o5: "history", m8o6: "kill 1337",
  m9o1: "ip addr", m9o2: "ping 10.0.0.1", m9o3: "ss -tunap", m9o4: "netstat -tunap", m9o5: "netstat -tunap | grep 4444",
  m10o1: "cat /var/log/final/breach.log", m10o2: "ls -la /opt/vault", m10o3: "cat /opt/vault/.core/flag.txt", m10o4: "submit CYPHRA{linux_master_2026}",
  m11o1: "ip addr", m11o2: "sudo grep FAILED /var/log/auth.log", m11o3: "ss -tunap", m11o4: "ufw deny from 185.220.101.7", m11o5: "ufw deny out to 185.220.101.7", m11o6: "ufw status", m11o7: "ping 10.0.0.1",
  c1o1: "grep FAILED /challenges/logs/auth.log", c1o2: "grep FAILED /challenges/logs/auth.log | wc -l", c1o3: "submit CYPHRA{185.220.101.7}",
  c2o1: "find /challenges/hidden -name \".flag\"", c2o2: "cat /challenges/hidden/.deep/.deeper/.flag", c2o3: "submit CYPHRA{hidden_hunter}",
  c3o1: "ls -l /challenges/perms", c3o2: "chmod 600 /challenges/perms/passwords.db", c3o3: "chmod 755 /challenges/perms/run.sh",
  c4o1: "netstat -tunap", c4o2: "kill 4444", c4o3: "netstat -tunap",
  c5o1: "cat /challenges/evidence/case.txt", c5o2: "cat /challenges/evidence/timeline.csv", c5o3: "cat /challenges/evidence/.carved/deleted_note.txt", c5o4: "submit CYPHRA{forensics_pro}",
  c6o1: "cat /challenges/passwords/users.csv", c6o2: "cut -d , -f 1 /challenges/passwords/users.csv", c6o3: "echo bob > ~/weak.txt; echo carol >> ~/weak.txt; echo eve >> ~/weak.txt",
  c7o1: "ps aux", c7o2: "kill 1337", c7o3: "kill 4444",
};

/** Three hint levels about one objective: nudge, the command to use, then the exact line. */
export function objectiveHints(o: { id: string; text: string }): [string, string, string] {
  const ans = OBJECTIVE_ANSWERS[o.id] ?? "";
  const cmds = [...new Set(ans.split(/;|\|/).map((c) => c.trim().split(/\s+/)[0]).filter(Boolean))];
  return [`Focus only on this step: "${o.text}". Read the objective words carefully — they name what to look for.`, cmds.length ? `Use: ${cmds.join(" , ")}` : "Re-read the briefing on the left.", ans ? `Type: ${ans}` : o.text];
}
