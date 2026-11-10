// Mission & challenge data. Pure data + validators, no rendering.
import { HOME, getNode } from "./fs";
import type { CmdRecord, Shell } from "./terminal";
import { ATTACKER_IP, LAB_IP, isContained } from "./network";

export type Tier = "basic" | "intermediate" | "advanced";
export type Objective = {
  id: string;
  text: string;
  tier: Tier;
  optional?: boolean;
  check: (r: CmdRecord, sh: Shell) => boolean;
};
export type Task = {
  id: string;
  kind: "mission" | "challenge";
  index: number;
  title: string;
  room: string;
  story: string;
  outcomes: string[];
  instructions: string;
  objectives: Objective[];
  hints: [string, string, string];
  flag?: string;
};

const is = (r: CmdRecord, c: string) => r.ok && r.cmd === c;
const hasFlag = (r: CmdRecord, f: string) => r.args.some((a) => a.startsWith("-") && a.includes(f));
const node = (sh: Shell, p: string) => getNode(sh.fs, p.replace("~", HOME));
const argHas = (r: CmdRecord, s: string) => r.args.some((a) => a.includes(s));
const outHas = (r: CmdRecord, s: string) => r.ok && r.output.includes(s);

export const MISSIONS: Task[] = [
  {
    id: "m1", kind: "mission", index: 1, title: "Welcome to Linux", room: "Main Cyber Lab",
    story: "Your first day at CYPHRA Academy. Before any operation, an operator must know where they are and who they are.",
    outcomes: ["Print the working directory", "List files, including hidden ones", "Identify your user"],
    instructions: "Use pwd, ls, ls -la and whoami to orient yourself in the system.",
    objectives: [
      { id: "m1o1", text: "Show your current location (pwd)", tier: "basic", check: (r) => is(r, "pwd") },
      { id: "m1o2", text: "List the files in your home (ls)", tier: "basic", check: (r) => is(r, "ls") },
      { id: "m1o3", text: "Reveal hidden files with ls -la", tier: "basic", check: (r) => is(r, "ls") && hasFlag(r, "a") && hasFlag(r, "l") },
      { id: "m1o4", text: "Confirm your identity (whoami)", tier: "basic", check: (r) => is(r, "whoami") },
      { id: "m1o5", text: "Optional: read the hidden .welcome file", tier: "basic", optional: true, check: (r) => is(r, "cat") && argHas(r, ".welcome") },
    ],
    hints: ["Every Linux session starts in your home directory.", "pwd = print working directory. ls lists; flags -l (long) and -a (all) can be combined.", "Type: pwd → /home/cyphra, then ls, then ls -la (shows .bashrc, .welcome), then whoami → cyphra"],
  },
  {
    id: "m2", kind: "mission", index: 2, title: "Directory Explorer", room: "Main Cyber Lab",
    story: "Intel says a quarterly report hides inside your documents tree. Navigate there manually.",
    outcomes: ["Move between directories with cd", "Use relative and absolute paths", "Return home"],
    instructions: "Enter ~/documents/reports, confirm with pwd, list it, then go back home.",
    objectives: [
      { id: "m2o1", text: "Enter the documents folder", tier: "basic", check: (r, sh) => is(r, "cd") && sh.cwd === HOME + "/documents" || (is(r, "cd") && sh.cwd === HOME + "/documents/reports") },
      { id: "m2o2", text: "Reach ~/documents/reports", tier: "basic", check: (r, sh) => is(r, "cd") && sh.cwd === HOME + "/documents/reports" },
      { id: "m2o3", text: "Confirm with pwd inside reports", tier: "basic", check: (r, sh) => is(r, "pwd") && sh.cwd === HOME + "/documents/reports" },
      { id: "m2o4", text: "List reports to locate q3.txt", tier: "basic", check: (r) => is(r, "ls") && outHas(r, "q3.txt") },
      { id: "m2o5", text: "Return home (cd or cd ~)", tier: "basic", check: (r, sh) => is(r, "cd") && sh.cwd === HOME },
    ],
    hints: ["Folders are nested: documents contains reports.", "cd <dir> enters; cd .. goes up; cd alone returns home.", "cd documents → cd reports → pwd → ls (q3.txt) → cd"],
  },
  {
    id: "m3", kind: "mission", index: 3, title: "File Creator", room: "Linux Training Room",
    story: "Set up an operations workspace for your team.",
    outcomes: ["Create directories", "Create empty files", "Write text into files with redirection"],
    instructions: "Create ~/project, an empty notes.txt inside it, and a readme.txt containing the word CYPHRA.",
    objectives: [
      { id: "m3o1", text: "Create directory ~/project", tier: "basic", check: (_r, sh) => node(sh, "~/project")?.type === "dir" },
      { id: "m3o2", text: "Create ~/project/notes.txt with touch", tier: "basic", check: (r, sh) => is(r, "touch") && node(sh, "~/project/notes.txt")?.type === "file" },
      { id: "m3o3", text: "Write 'CYPHRA' into ~/project/readme.txt using echo >", tier: "intermediate", check: (r, sh) => is(r, "echo") && !!node(sh, "~/project/readme.txt")?.content?.includes("CYPHRA") },
    ],
    hints: ["Make the folder before putting files in it.", "mkdir makes folders, touch makes files, echo text > file writes text.", "mkdir ~/project → touch ~/project/notes.txt → echo \"CYPHRA rocks\" > ~/project/readme.txt"],
  },
  {
    id: "m4", kind: "mission", index: 4, title: "File Investigator", room: "Linux Training Room",
    story: "An incident report landed in ~/investigation. Read it carefully — something is hidden.",
    outcomes: ["Read files with cat", "Preview with head/tail", "Identify file types", "Find hidden clues"],
    instructions: "Read report.txt, view the first and last lines of evidence.log, check a file type, and uncover the hidden clue.",
    objectives: [
      { id: "m4o1", text: "Read report.txt with cat", tier: "basic", check: (r) => is(r, "cat") && outHas(r, "INCIDENT REPORT") },
      { id: "m4o2", text: "Show the start of evidence.log with head", tier: "basic", check: (r) => is(r, "head") && outHas(r, "BEGIN EVIDENCE") },
      { id: "m4o3", text: "Show the end of evidence.log with tail (find the access code)", tier: "basic", check: (r) => is(r, "tail") && outHas(r, "DELTA-7") },
      { id: "m4o4", text: "Identify a file's type with file", tier: "intermediate", check: (r) => is(r, "file") },
      { id: "m4o5", text: "Discover the hidden clue (OMEGA-42)", tier: "intermediate", check: (r) => outHas(r, "OMEGA-42") && ["cat", "less", "more", "head", "tail"].includes(r.cmd) },
    ],
    hints: ["cd into ~/investigation first. Hidden files don't show in plain ls.", "head/tail show first/last lines. ls -a reveals dotfiles.", "cat report.txt → head evidence.log → tail evidence.log → file report.txt → ls -a → cat .hidden_clue"],
  },
  {
    id: "m5", kind: "mission", index: 5, title: "File Operations", room: "Linux Training Room",
    story: "~/workspace is a mess. Back up the draft, organize, and clean junk.",
    outcomes: ["Copy files", "Move/rename files", "Delete files and empty directories"],
    instructions: "Copy draft.txt into backup/, rename draft.txt to final.txt, delete temp.tmp, remove empty old_empty/.",
    objectives: [
      { id: "m5o1", text: "Copy draft.txt into ~/workspace/backup/", tier: "basic", check: (r, sh) => is(r, "cp") && node(sh, "~/workspace/backup/draft.txt")?.type === "file" },
      { id: "m5o2", text: "Rename draft.txt to final.txt with mv", tier: "basic", check: (r, sh) => is(r, "mv") && !!node(sh, "~/workspace/final.txt") && !node(sh, "~/workspace/draft.txt") },
      { id: "m5o3", text: "Delete temp.tmp with rm", tier: "basic", check: (r, sh) => is(r, "rm") && !node(sh, "~/workspace/temp.tmp") },
      { id: "m5o4", text: "Remove empty folder old_empty with rmdir", tier: "intermediate", check: (r, sh) => is(r, "rmdir") && !node(sh, "~/workspace/old_empty") },
    ],
    hints: ["Do the backup copy before renaming.", "cp SRC DEST, mv OLD NEW, rm FILE, rmdir EMPTY_DIR.", "cd ~/workspace → cp draft.txt backup/ → mv draft.txt final.txt → rm temp.tmp → rmdir old_empty"],
  },
  {
    id: "m6", kind: "mission", index: 6, title: "Permission Control", room: "Server Room",
    story: "The deploy script won't run and the private key is world-writable. Lock it down.",
    outcomes: ["Read permission strings", "Use octal and symbolic chmod"],
    instructions: "Inspect ~/secure with ls -l, make script.sh executable, set private.key to 600.",
    objectives: [
      { id: "m6o1", text: "Inspect permissions in ~/secure with ls -l", tier: "basic", check: (r) => is(r, "ls") && hasFlag(r, "l") && outHas(r, "private.key") },
      { id: "m6o2", text: "Make script.sh executable for the owner", tier: "intermediate", check: (r, sh) => is(r, "chmod") && node(sh, "~/secure/script.sh")?.mode[2] === "x" },
      { id: "m6o3", text: "Set private.key to rw------- (600)", tier: "intermediate", check: (r, sh) => is(r, "chmod") && node(sh, "~/secure/private.key")?.mode === "rw-------" },
    ],
    hints: ["Permissions read owner|group|others, each r w x.", "chmod +x adds execute. Octal: r=4 w=2 x=1, so 6=rw.", "cd ~/secure → ls -l → chmod +x script.sh → chmod 600 private.key → ls -l"],
  },
  {
    id: "m7", kind: "mission", index: 7, title: "Search Mission", room: "Digital Forensics Room",
    story: "Suspicious activity is buried in logs under ~/logs. Hunt it down.",
    outcomes: ["Find files by name", "Search text with grep", "Count and sort results"],
    instructions: "Find all .log files, grep for SUSPICIOUS, count matches with wc -l, and sort users.txt.",
    objectives: [
      { id: "m7o1", text: "Find all *.log files with find", tier: "intermediate", check: (r) => is(r, "find") && r.args.includes("-name") && outHas(r, ".log") },
      { id: "m7o2", text: "grep SUSPICIOUS in a log", tier: "intermediate", check: (r) => is(r, "grep") && outHas(r, "SUSPICIOUS") },
      { id: "m7o3", text: "Count suspicious lines (grep … | wc -l)", tier: "advanced", check: (r) => is(r, "wc") && r.line.includes("grep") && r.line.includes("SUSPICIOUS") && /^\d+$/.test(r.output.trim()) },
      { id: "m7o4", text: "Sort users.txt alphabetically", tier: "intermediate", check: (r) => is(r, "sort") && r.output.startsWith("adam") },
    ],
    hints: ["Start in ~/logs. Pipes (|) send one command's output to another.", "find . -name \"*.log\"; grep WORD file; wc -l counts lines.", "find ~ -name \"*.log\" → grep SUSPICIOUS ~/logs/app.log → grep SUSPICIOUS ~/logs/app.log | wc -l (2) → sort ~/logs/users.txt"],
  },
  {
    id: "m8", kind: "mission", index: 8, title: "System Investigation", room: "Network Operations Center",
    story: "CPU usage spiked overnight. Someone else may be logged in.",
    outcomes: ["List processes", "Spot resource abuse", "Check sessions and identity", "Terminate a process"],
    instructions: "Use ps, top, who, id and history. Terminate the cryptominer process.",
    objectives: [
      { id: "m8o1", text: "List processes with ps", tier: "basic", check: (r) => is(r, "ps") },
      { id: "m8o2", text: "Check top to see CPU hogs", tier: "intermediate", check: (r) => is(r, "top") },
      { id: "m8o3", text: "See who is logged in", tier: "basic", check: (r) => is(r, "who") },
      { id: "m8o4", text: "Check your identity and groups with id", tier: "basic", check: (r) => is(r, "id") },
      { id: "m8o5", text: "Review your command history", tier: "basic", check: (r) => is(r, "history") },
      { id: "m8o6", text: "Kill the suspicious cryptominer", tier: "advanced", check: (r, sh) => is(r, "kill") && sh.killed.includes(1337) },
    ],
    hints: ["Look for a process with very high %CPU.", "top sorts by CPU. kill PID ends a process.", "ps → top (1337 cryptominer 87%) → who → id → history → kill 1337"],
  },
  {
    id: "m9", kind: "mission", index: 9, title: "Network Investigation", room: "Network Operations Center",
    story: "An outbound connection is talking to a known bad IP. Find it.",
    outcomes: ["Read interfaces", "Test reachability", "Inspect sockets and connections"],
    instructions: "Run ip, ping the gateway 10.0.0.1, inspect ss and netstat, then isolate the port 4444 line with grep.",
    objectives: [
      { id: "m9o1", text: "Show interfaces with ip addr", tier: "basic", check: (r) => is(r, "ip") },
      { id: "m9o2", text: "Ping 10.0.0.1", tier: "basic", check: (r) => is(r, "ping") && r.args.includes("10.0.0.1") },
      { id: "m9o3", text: "List sockets with ss", tier: "intermediate", check: (r) => is(r, "ss") },
      { id: "m9o4", text: "List connections with netstat", tier: "intermediate", check: (r) => is(r, "netstat") },
      { id: "m9o5", text: "Isolate the suspicious 4444 connection (netstat | grep 4444)", tier: "advanced", check: (r) => is(r, "grep") && r.line.includes("netstat") && outHas(r, "185.220.101.7") },
    ],
    hints: ["Unusual high ports talking to foreign IPs are red flags.", "ip addr, ping HOST, ss -tunap, netstat -tunap. Pipe into grep.", "ip addr → ping 10.0.0.1 → ss -tunap → netstat -tunap → netstat -tunap | grep 4444"],
  },
  {
    id: "m10", kind: "mission", index: 10, title: "Final CYPHRA Mission", room: "Final Mission Room",
    story: "The attacker left a trail. Follow the breach log, find the hidden core, and verify the master flag.",
    outcomes: ["Combine navigation, search and reading", "Find hidden directories", "Verify a flag"],
    instructions: "Read /var/log/final/breach.log, locate the hidden flag under /opt/vault, read it, and submit it.",
    flag: "CYPHRA{linux_master_2026}",
    objectives: [
      { id: "m10o1", text: "Read the breach log in /var/log/final", tier: "intermediate", check: (r) => r.ok && outHas(r, "payload dropped") },
      { id: "m10o2", text: "Reveal the hidden .core directory in /opt/vault", tier: "intermediate", check: (r) => (is(r, "ls") || is(r, "find") || is(r, "tree")) && outHas(r, ".core") },
      { id: "m10o3", text: "Read the flag file", tier: "advanced", check: (r) => r.ok && r.cmd !== "submit" && r.cmd !== "echo" && outHas(r, "CYPHRA{linux_master_2026}") },
      { id: "m10o4", text: "Verify with: submit <flag>", tier: "advanced", check: (r) => is(r, "submit") && r.args[0] === "CYPHRA{linux_master_2026}" },
    ],
    hints: ["The breach log mentions where the payload landed.", "ls -la shows dot-directories; find can search by -name.", "cat /var/log/final/breach.log → ls -la /opt/vault → cat /opt/vault/.core/flag.txt → submit CYPHRA{linux_master_2026}"],
  },
];

MISSIONS.push({
  id: "m11", kind: "mission", index: 11, title: "Trace & Block the Attacker", room: "Network Operations Center",
  story: "SSH logs show repeated failed logins followed by a root login. Correlate that source IP with the foreign socket, then contain traffic in both directions. An IP is a lead, not proof of a person's identity; this lab uses scripted evidence.",
  outcomes: ["Distinguish your local IP from a remote IP", "Correlate authentication logs and sockets", "Block inbound and outbound traffic", "Verify containment without blocking the gateway"],
  instructions: "Run ip addr to find your own IP. The login log is admin-only, so search it with sudo grep FAILED /var/log/auth.log and compare it with ss -tunap. Never block your own router (10.0.0.1). Block the confirmed attacker using ufw deny from IP and ufw deny out to IP, then verify with ufw status. This lab's firewall is already active; all rules and connections are simulated, not changes to your computer.",
  objectives: [
    { id: "m11o1", text: "Find your local IP with ip addr", tier: "basic", check: (r) => is(r, "ip") && r.args[0] === "addr" && outHas(r, LAB_IP) },
    { id: "m11o2", text: "Find the repeated source IP in FAILED SSH logins (admin-only log: use sudo)", tier: "intermediate", check: (r) => is(r, "grep") && r.args.includes("/var/log/auth.log") && outHas(r, "FAILED") && outHas(r, ATTACKER_IP) },
    { id: "m11o3", text: "Correlate the attacker IP with the foreign socket", tier: "intermediate", check: (r) => (is(r, "ss") || is(r, "netstat")) && outHas(r, `${ATTACKER_IP}:6667`) },
    { id: "m11o4", text: "Block inbound traffic from the attacker (ufw deny from IP)", tier: "advanced", check: (r, sh) => is(r, "ufw") && r.args.join(" ") === `deny from ${ATTACKER_IP}` && sh.firewall.inbound.includes(ATTACKER_IP) },
    { id: "m11o5", text: "Block outbound traffic to the attacker (ufw deny out to IP)", tier: "advanced", check: (r, sh) => is(r, "ufw") && r.args.join(" ") === `deny out to ${ATTACKER_IP}` && sh.firewall.outbound.includes(ATTACKER_IP) },
    { id: "m11o6", text: "Verify both DENY rules with ufw status", tier: "intermediate", check: (r, sh) => is(r, "ufw") && r.args.join(" ") === "status" && isContained(sh.firewall, ATTACKER_IP) && outHas(r, "DENY IN") && outHas(r, "DENY OUT") },
    { id: "m11o7", text: "Optional: confirm the gateway still responds after containment", tier: "intermediate", optional: true, check: (r, sh) => is(r, "ping") && r.args.includes("10.0.0.1") && isContained(sh.firewall, ATTACKER_IP) && outHas(r, "2 received, 0% packet loss") },
  ],
  hints: [
    "ip addr shows your own address, not the attacker. Compare repeated FAILED logins and the successful root login with the Foreign Address column in ss.",
    "The pattern: sudo grep WORD FILE reads an admin-only log; ss -tunap lists live sockets. Inbound blocks the source; outbound blocks the destination. Verify both with ufw status. A firewall block does not terminate the backdoor process.",
    "ip addr → sudo grep FAILED /var/log/auth.log → ss -tunap → ufw deny from 185.220.101.7 → ufw deny out to 185.220.101.7 → ufw status. Optional: netstat -tunap → ping 10.0.0.1",
  ],
});

export const CHALLENGES: Task[] = [
  {
    id: "c1", kind: "challenge", index: 1, title: "Log Analysis", room: "Advanced Cybersecurity Lab",
    story: "Brute-force attempts hit SSH. Identify the attacker IP and how many failures occurred.",
    outcomes: ["Filter logs", "Count events"], instructions: "Work in /challenges/logs/auth.log.",
    objectives: [
      { id: "c1o1", text: "Filter FAILED lines with grep", tier: "intermediate", check: (r) => is(r, "grep") && outHas(r, "FAILED") && !outHas(r, "Accepted") },
      { id: "c1o2", text: "Count the failures (4) with a pipe to wc -l", tier: "advanced", check: (r) => is(r, "wc") && r.line.includes("FAILED") && r.output.trim() === "4" },
      { id: "c1o3", text: "Submit the top attacker IP: submit CYPHRA{185.220.101.7}", tier: "advanced", check: (r) => is(r, "submit") && r.args[0] === "CYPHRA{185.220.101.7}" },
    ],
    hints: ["Failed logins say FAILED.", "grep FAILED file | wc -l; the IP appearing most is the attacker.", "grep FAILED /challenges/logs/auth.log | wc -l → 4; submit CYPHRA{185.220.101.7}"],
  },
  {
    id: "c2", kind: "challenge", index: 2, title: "Hidden File Discovery", room: "Advanced Cybersecurity Lab",
    story: "A flag is buried in nested hidden folders in /challenges/hidden.", outcomes: ["Recursive search for dotfiles"],
    instructions: "Find and read the hidden flag, then submit it.", flag: "CYPHRA{hidden_hunter}",
    objectives: [
      { id: "c2o1", text: "Locate the .flag file", tier: "intermediate", check: (r) => (is(r, "find") || is(r, "tree") || is(r, "ls")) && outHas(r, ".flag") },
      { id: "c2o2", text: "Read the flag", tier: "intermediate", check: (r) => r.ok && r.cmd !== "submit" && r.cmd !== "echo" && outHas(r, "CYPHRA{hidden_hunter}") },
      { id: "c2o3", text: "Submit the flag", tier: "advanced", check: (r) => is(r, "submit") && r.args[0] === "CYPHRA{hidden_hunter}" },
    ],
    hints: ["Hidden names begin with '.'", "find /challenges/hidden -name \".flag\"", "cat /challenges/hidden/.deep/.deeper/.flag → submit CYPHRA{hidden_hunter}"],
  },
  {
    id: "c3", kind: "challenge", index: 3, title: "Permission Investigation", room: "Server Room",
    story: "passwords.db is world-readable and writable; run.sh cannot execute.", outcomes: ["Audit and fix permissions"],
    instructions: "In /challenges/perms: set passwords.db to 600 and run.sh to 755.",
    objectives: [
      { id: "c3o1", text: "Audit with ls -l", tier: "basic", check: (r) => is(r, "ls") && hasFlag(r, "l") && outHas(r, "passwords.db") },
      { id: "c3o2", text: "passwords.db → 600", tier: "intermediate", check: (r, sh) => is(r, "chmod") && getNode(sh.fs, "/challenges/perms/passwords.db")?.mode === "rw-------" },
      { id: "c3o3", text: "run.sh → 755", tier: "intermediate", check: (r, sh) => is(r, "chmod") && getNode(sh.fs, "/challenges/perms/run.sh")?.mode === "rwxr-xr-x" },
    ],
    hints: ["Secrets should only be readable by the owner.", "Octal: 7=rwx, 5=r-x, 6=rw-, 0=---.", "chmod 600 /challenges/perms/passwords.db → chmod 755 /challenges/perms/run.sh"],
  },
  {
    id: "c4", kind: "challenge", index: 4, title: "Network Detective", room: "Network Operations Center",
    story: "A reverse shell is active. Identify its port and kill its process.", outcomes: ["Correlate sockets and processes"],
    instructions: "Use netstat/ss to find the foreign connection and kill the owning PID.",
    objectives: [
      { id: "c4o1", text: "Find the ESTABLISHED foreign connection", tier: "intermediate", check: (r) => (is(r, "netstat") || is(r, "ss") || is(r, "grep")) && outHas(r, "185.220.101.7:6667") },
      { id: "c4o2", text: "Kill the backdoor process", tier: "advanced", check: (r, sh) => is(r, "kill") && sh.killed.includes(4444) },
      { id: "c4o3", text: "Confirm it's gone with netstat", tier: "intermediate", check: (r, sh) => is(r, "netstat") && sh.killed.includes(4444) },
    ],
    hints: ["The PID/Program column links sockets to processes.", "netstat -tunap then kill PID.", "netstat -tunap → see 4444/nc → kill 4444 → netstat -tunap"],
  },
  {
    id: "c5", kind: "challenge", index: 5, title: "Digital Forensics", room: "Digital Forensics Room",
    story: "A suspect wiped a note, but carved remnants remain in /challenges/evidence.", outcomes: ["Examine evidence", "Recover carved data"],
    instructions: "Review case files, find the carved data, recover the flag.", flag: "CYPHRA{forensics_pro}",
    objectives: [
      { id: "c5o1", text: "Read the case file", tier: "basic", check: (r) => r.ok && outHas(r, "Case 0451") },
      { id: "c5o2", text: "Review the timeline", tier: "basic", check: (r) => r.ok && outHas(r, "exfil") },
      { id: "c5o3", text: "Recover the carved flag", tier: "advanced", check: (r) => r.ok && r.cmd !== "submit" && r.cmd !== "echo" && outHas(r, "CYPHRA{forensics_pro}") },
      { id: "c5o4", text: "Submit the flag", tier: "advanced", check: (r) => is(r, "submit") && r.args[0] === "CYPHRA{forensics_pro}" },
    ],
    hints: ["Carved data is often hidden.", "ls -la, or grep -r CYPHRA on the folder.", "cat case.txt → cat timeline.csv → grep -r CYPHRA /challenges/evidence → submit CYPHRA{forensics_pro}"],
  },
  {
    id: "c6", kind: "challenge", index: 6, title: "Password Security", room: "Advanced Cybersecurity Lab",
    story: "Audit /challenges/passwords/users.csv and report weak passwords.", outcomes: ["Recognize weak passwords", "Build a report with redirection"],
    instructions: "Identify accounts with common weak passwords (bob, carol, eve) and write their names to ~/weak.txt.",
    objectives: [
      { id: "c6o1", text: "Read the user list", tier: "basic", check: (r) => r.ok && outHas(r, "alice,") },
      { id: "c6o2", text: "Extract usernames with cut -d , -f 1", tier: "intermediate", check: (r) => is(r, "cut") && outHas(r, "dave") && !outHas(r, ",") },
      { id: "c6o3", text: "Write weak accounts (bob, carol, eve) into ~/weak.txt", tier: "advanced", check: (_r, sh) => { const c = getNode(sh.fs, HOME + "/weak.txt")?.content ?? ""; return ["bob", "carol", "eve"].every((u) => c.includes(u)) && !c.includes("alice") && !c.includes("dave"); } },
    ],
    hints: ["123456, password and qwerty top every breach list.", "cut splits columns; echo NAME >> file appends.", "echo bob > ~/weak.txt && echo carol >> ~/weak.txt && echo eve >> ~/weak.txt"],
  },
  {
    id: "c7", kind: "challenge", index: 7, title: "Process Investigation", room: "Server Room",
    story: "Two rogue processes run as root. Terminate both.", outcomes: ["Triage processes"],
    instructions: "Use ps/top to identify the cryptominer and the nc backdoor, then kill both.",
    objectives: [
      { id: "c7o1", text: "Inspect processes", tier: "basic", check: (r) => is(r, "ps") || is(r, "top") },
      { id: "c7o2", text: "Kill the cryptominer", tier: "advanced", check: (r, sh) => is(r, "kill") && sh.killed.includes(1337) },
      { id: "c7o3", text: "Kill the nc backdoor", tier: "advanced", check: (r, sh) => is(r, "kill") && sh.killed.includes(4444) },
    ],
    hints: ["Legit services: init, sshd, cron, nginx, bash.", "ps aux | grep root; kill PID.", "kill 1337 && kill 4444"],
  },
];

export const ALL_TASKS = [...MISSIONS, ...CHALLENGES];
export const taskById = (id: string) => ALL_TASKS.find((t) => t.id === id);
