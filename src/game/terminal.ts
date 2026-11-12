// Controlled command interpreter. Everything is simulated against the virtual FS.
import { FNode, HOME, clone, createFS, displayPath, getNode, normalize, parentOf } from "./fs";
import { ATTACKER_IP, GATEWAY_IP, LAB_IP, isIPv4, type Firewall } from "./network";

export type Proc = { pid: number; user: string; cpu: number; cmd: string };
export type Shell = {
  fs: FNode;
  cwd: string;
  history: string[];
  procs: Proc[];
  killed: number[];
  submitted: string[];
  firewall: Firewall;
  sudo: boolean;
};

export type CmdRecord = { line: string; cmd: string; args: string[]; output: string; ok: boolean };

/** Each task gets its own sandbox; only that task's hidden flag exists in it. */
export const newShell = (taskId?: string): Shell => ({
  fs: createFS(taskId),
  cwd: HOME,
  history: [],
  procs: [
    { pid: 1, user: "root", cpu: 0.1, cmd: "/sbin/init" },
    { pid: 412, user: "root", cpu: 0.3, cmd: "sshd" },
    { pid: 733, user: "cyphra", cpu: 0.5, cmd: "bash" },
    { pid: 980, user: "root", cpu: 0.2, cmd: "cron" },
    { pid: 1337, user: "root", cpu: 87.4, cmd: "./cryptominer --hidden" },
    { pid: 2048, user: "www", cpu: 1.2, cmd: "nginx" },
    { pid: 4444, user: "root", cpu: 12.9, cmd: "nc -lvp 4444 (backdoor)" },
  ],
  killed: [],
  submitted: [],
  firewall: { inbound: [], outbound: [] },
  sudo: false,
});

export const COMMANDS = [
  "pwd","ls","cd","mkdir","touch","echo","cat","clear","whoami","hostname","date","uname","history","help","man",
  "cp","mv","rm","rmdir","find","file","head","tail","tree","grep","wc","sort","uniq","cut","chmod","chown","diff",
  "less","more","du","df","ps","top","kill","who","id","groups","ip","ping","ss","netstat","ufw","submit","sudo",
];

const MAN: Record<string, string> = {
  pwd: "print working directory", ls: "list directory contents (-l long, -a all)", cd: "change directory",
  mkdir: "make directories (-p)", touch: "create empty file", echo: "print text", cat: "print file contents",
  head: "first lines (-n N)", tail: "last lines (-n N)", grep: "search text (-i, -c, -n, -r)", wc: "count (-l -w -c)",
  find: "find files: find PATH -name PATTERN [-type f|d]", chmod: "change mode: chmod 755 file | chmod +x file",
  ps: "list processes (aux)", kill: "terminate process: kill PID", ping: "test reachability (simulated)",
  netstat: "network connections (simulated)", ss: "socket statistics (simulated)", submit: "submit a flag: submit CYPHRA{...}",
  sudo: "run one command as admin (simulated): sudo cat /var/log/auth.log", ufw: "simulated firewall (active in this lab): ufw deny from IP | ufw deny out to IP | ufw status. Inbound rules block traffic from a source; outbound rules block traffic to a destination. Changes apply only to this sandbox.",
};

function tokenize(s: string): string[] {
  const out: string[] = [];
  let cur = "", q: string | null = null, has = false;
  for (const c of s) {
    if (q) { if (c === q) q = null; else cur += c; }
    else if (c === '"' || c === "'") { q = c; has = true; }
    else if (/\s/.test(c)) { if (cur || has) out.push(cur); cur = ""; has = false; }
    else cur += c;
  }
  if (cur || has) out.push(cur);
  return out;
}

function splitFlags(args: string[]) {
  const flags = new Set<string>();
  const rest: string[] = [];
  for (const a of args) {
    if (/^-[a-zA-Z]+$/.test(a)) for (const ch of a.slice(1)) flags.add(ch);
    else rest.push(a);
  }
  return { flags, rest };
}

const globRe = (p: string) => new RegExp("^" + p.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$");

function modeToOctal(m: string) {
  return [0, 3, 6].map((i) => (m[i] === "r" ? 4 : 0) + (m[i + 1] === "w" ? 2 : 0) + (m[i + 2] === "x" ? 1 : 0)).join("");
}
function octalToMode(o: string) {
  return o.split("").map((c) => { const n = +c; return (n & 4 ? "r" : "-") + (n & 2 ? "w" : "-") + (n & 1 ? "x" : "-"); }).join("");
}

class Err extends Error {}

/** Owner-read-only files need sudo (simulated). */
function canRead(sh: Shell, n: FNode) {
  return sh.sudo || n.owner !== "root" || n.mode[6] === "r";
}


function run(sh: Shell, cmd: string, args: string[], stdin: string | null): string {
  const R = (p: string) => normalize(p, sh.cwd);
  const need = (p: string) => { const n = getNode(sh.fs, R(p)); if (!n) throw new Err(`${cmd}: ${p}: No such file or directory`); return n; };
  const readSrc = (files: string[]) => {
    if (!files.length) { if (stdin === null) throw new Err(`${cmd}: missing file operand`); return stdin; }
    return files.map((p) => {
      const n = need(p);
      if (n.type === "dir") throw new Err(`${cmd}: ${p}: Is a directory`);
      if (!canRead(sh, n)) throw new Err(`${cmd}: ${p}: Permission denied${sh.sudo ? "" : " — this file is admin-only. Try: sudo " + cmd + " " + p}`);
      return n.content ?? "";
    }).join("\n");
  };
  const { flags, rest } = splitFlags(args);
  const nArg = () => { const i = args.indexOf("-n"); return i >= 0 ? parseInt(args[i + 1]) || 10 : 10; };
  const withoutN = () => { const i = args.indexOf("-n"); return i >= 0 ? args.filter((_, j) => j !== i && j !== i + 1) : args; };

  switch (cmd) {
    case "pwd": return sh.cwd;
    case "whoami": return sh.sudo ? "root" : "cyphra";
    case "sudo": {
      if (!args.length) throw new Err("sudo: usage: sudo <command> — run one command with admin rights (simulated)");
      const [sub, ...subArgs] = args;
      if (sub === "sudo") throw new Err("sudo: you are already root");
      if (!COMMANDS.includes(sub)) throw new Err(`sudo: ${sub}: command not found`);
      const was = sh.sudo; sh.sudo = true;
      try { return run(sh, sub, subArgs, stdin); } finally { sh.sudo = was; }
    }
    case "hostname": return "cyphra-lab";
    case "date": return new Date().toString();
    case "uname": return flags.has("a") ? "Linux cyphra-lab 6.8.0-cyphra #1 SMP x86_64 GNU/Linux" : "Linux";
    case "echo": return args.join(" ");
    case "clear": return "\u0000CLEAR";
    case "history": return sh.history.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`).join("\n");
    case "help": return "Available commands:\n" + COMMANDS.join("  ") + "\nType 'man <command>' for details. All commands are simulated safely.";
    case "man": { if (!rest[0]) throw new Err("What manual page do you want?"); return MAN[rest[0]] ? `${rest[0].toUpperCase()}(1)\n  ${rest[0]} - ${MAN[rest[0]]}` : COMMANDS.includes(rest[0]) ? `${rest[0]} - simulated command` : (() => { throw new Err(`No manual entry for ${rest[0]}`); })(); }
    case "ls": {
      const target = rest[0] ?? ".";
      const n = need(target);
      if (n.type === "file") return flags.has("l") ? `-${n.mode} 1 ${n.owner} ${n.owner} ${(n.content ?? "").length} ${n.name}` : n.name;
      let names = Object.keys(n.children!).sort();
      if (!flags.has("a")) names = names.filter((x) => !x.startsWith("."));
      if (flags.has("l")) {
        const rows = names.map((x) => { const c = n.children![x]; return `${c.type === "dir" ? "d" : "-"}${c.mode} 1 ${c.owner} ${c.owner} ${String(c.type === "dir" ? 4096 : (c.content ?? "").length).padStart(5)} Nov  8 ${x}`; });
        if (flags.has("a")) rows.unshift(`d${n.mode} 2 ${n.owner} ${n.owner}  4096 Nov  8 .`, `drwxr-xr-x 3 root root  4096 Nov  8 ..`);
        return `total ${rows.length}\n` + rows.join("\n");
      }
      return (flags.has("a") ? [".", "..", ...names] : names).join("  ");
    }
    case "cd": {
      const p = R(rest[0] ?? "~");
      const n = getNode(sh.fs, p);
      if (!n) throw new Err(`cd: ${rest[0]}: No such file or directory`);
      if (n.type !== "dir") throw new Err(`cd: ${rest[0]}: Not a directory`);
      sh.cwd = p; return "";
    }
    case "mkdir": {
      if (!rest.length) throw new Err("mkdir: missing operand");
      for (const p of rest) {
        const abs = R(p);
        if (getNode(sh.fs, abs)) { if (flags.has("p")) continue; throw new Err(`mkdir: cannot create directory '${p}': File exists`); }
        const parts = abs.split("/").filter(Boolean); let cur = sh.fs;
        for (let i = 0; i < parts.length; i++) {
          let nx = cur.children![parts[i]];
          if (!nx) {
            if (i < parts.length - 1 && !flags.has("p")) throw new Err(`mkdir: cannot create directory '${p}': No such file or directory`);
            nx = { type: "dir", name: parts[i], mode: "rwxr-xr-x", owner: "cyphra", children: {} }; cur.children![parts[i]] = nx;
          }
          cur = nx;
        }
      }
      return "";
    }
    case "touch": {
      if (!rest.length) throw new Err("touch: missing file operand");
      for (const p of rest) { const abs = R(p); if (getNode(sh.fs, abs)) continue; writeFile(sh, abs, "", false, p); }
      return "";
    }
    case "cat": return readSrc(rest);
    case "less": case "more": return readSrc(rest);
    case "head": { const t = readSrc(splitFlags(withoutN()).rest); return t.split("\n").slice(0, nArg()).join("\n"); }
    case "tail": { const t = readSrc(splitFlags(withoutN()).rest); return t.split("\n").slice(-nArg()).join("\n"); }
    case "file": { if (!rest[0]) throw new Err("file: missing operand"); return rest.map((p) => { const n = need(p); return `${p}: ${n.type === "dir" ? "directory" : n.content?.startsWith("#!") ? "Bourne-Again shell script, ASCII text executable" : n.content ? "ASCII text" : "empty"}`; }).join("\n"); }
    case "tree": {
      const n = need(rest[0] ?? "."); const lines: string[] = [rest[0] ?? "."];
      const walk = (x: FNode, pre: string) => { const ks = Object.keys(x.children ?? {}).filter((k) => flags.has("a") || !k.startsWith(".")).sort(); ks.forEach((k, i) => { const last = i === ks.length - 1; lines.push(pre + (last ? "└── " : "├── ") + k); if (x.children![k].type === "dir") walk(x.children![k], pre + (last ? "    " : "│   ")); }); };
      walk(n, ""); return lines.join("\n");
    }
    case "cp": case "mv": {
      if (rest.length < 2) throw new Err(`${cmd}: missing destination file operand`);
      const src = need(rest[0]);
      if (src.type === "dir" && cmd === "cp" && !flags.has("r")) throw new Err(`cp: -r not specified; omitting directory '${rest[0]}'`);
      let dst = R(rest[1]); const dn = getNode(sh.fs, dst);
      if (dn?.type === "dir") dst = dst + "/" + src.name;
      const [pp, nm] = parentOf(dst); const parent = getNode(sh.fs, pp);
      if (!parent || parent.type !== "dir") throw new Err(`${cmd}: cannot create '${rest[1]}': No such file or directory`);
      const copy = clone(src); copy.name = nm; parent.children![nm] = copy;
      if (cmd === "mv") { const [sp, sn] = parentOf(R(rest[0])); delete getNode(sh.fs, sp)!.children![sn]; }
      return "";
    }
    case "rm": {
      if (!rest.length) throw new Err("rm: missing operand");
      for (const p of rest) {
        const abs = R(p); const n = getNode(sh.fs, abs);
        if (!n) { if (flags.has("f")) continue; throw new Err(`rm: cannot remove '${p}': No such file or directory`); }
        if (n.type === "dir" && !flags.has("r")) throw new Err(`rm: cannot remove '${p}': Is a directory`);
        if (abs === "/" || abs === HOME) throw new Err(`rm: refusing to remove '${p}' (protected in CYPHRA)`);
        const [pp, nm] = parentOf(abs); delete getNode(sh.fs, pp)!.children![nm];
      }
      return "";
    }
    case "rmdir": {
      if (!rest.length) throw new Err("rmdir: missing operand");
      for (const p of rest) { const n = need(p); if (n.type !== "dir") throw new Err(`rmdir: failed to remove '${p}': Not a directory`); if (Object.keys(n.children!).length) throw new Err(`rmdir: failed to remove '${p}': Directory not empty`); const [pp, nm] = parentOf(R(p)); delete getNode(sh.fs, pp)!.children![nm]; }
      return "";
    }
    case "find": {
      const start = rest[0] && !rest[0].startsWith("-") ? args[0] : ".";
      const ni = args.indexOf("-name"); const ti = args.indexOf("-type");
      const re = ni >= 0 ? globRe(args[ni + 1] ?? "*") : null; const ty = ti >= 0 ? args[ti + 1] : null;
      const root = need(start); const res: string[] = [];
      const walk = (n: FNode, path: string) => {
        if ((!re || re.test(n.name)) && (!ty || (ty === "d") === (n.type === "dir"))) res.push(path);
        if (n.type === "dir") for (const k of Object.keys(n.children!).sort()) walk(n.children![k], path.replace(/\/$/, "") + "/" + k);
      };
      walk(root, start); return res.join("\n");
    }
    case "grep": {
      const [pat, ...files] = rest; if (!pat) throw new Err("grep: missing pattern. Usage: grep PATTERN [FILE]");
      const re = new RegExp(pat.replace(/[.+^${}()|[\]\\*?]/g, "\\$&"), flags.has("i") ? "i" : "");
      const srcs: [string, string][] = [];
      if (!files.length) { if (stdin === null) throw new Err("grep: no input. Provide a file or pipe text in."); srcs.push(["", stdin]); }
      for (const p of files) {
        const n = need(p);
        if (n.type === "dir") { if (!flags.has("r")) throw new Err(`grep: ${p}: Is a directory`); const walk = (x: FNode, pa: string) => { if (x.type === "file") { const c = x.content ?? ""; if (canRead(sh, x)) srcs.push([pa, c]); } else for (const k in x.children) walk(x.children[k], pa + "/" + k); }; walk(n, p.replace(/\/$/, "")); }
        else { if (!canRead(sh, n)) throw new Err(`grep: ${p}: Permission denied${sh.sudo ? "" : " — admin-only file. Try: sudo grep " + pat + " " + p}`); srcs.push([p, n.content ?? ""]); }
      }
      const multi = srcs.length > 1; const out: string[] = []; let count = 0;
      for (const [nm, txt] of srcs) txt.split("\n").forEach((l, i) => { if (re.test(l)) { count++; out.push((multi ? nm + ":" : "") + (flags.has("n") ? i + 1 + ":" : "") + l); } });
      return flags.has("c") ? String(count) : out.join("\n");
    }
    case "wc": {
      const t = readSrc(rest); const l = t ? t.split("\n").length : 0; const w = t.split(/\s+/).filter(Boolean).length;
      if (flags.has("l")) return String(l); if (flags.has("w")) return String(w); if (flags.has("c")) return String(t.length);
      return `${l} ${w} ${t.length}${rest[0] ? " " + rest[0] : ""}`;
    }
    case "sort": { const ls = readSrc(rest).split("\n").sort(); if (flags.has("r")) ls.reverse(); return ls.join("\n"); }
    case "uniq": { const ls = readSrc(rest).split("\n"); const out: string[] = []; const cnt: number[] = []; ls.forEach((l) => { if (out[out.length - 1] === l) cnt[cnt.length - 1]++; else { out.push(l); cnt.push(1); } }); return flags.has("c") ? out.map((l, i) => `${String(cnt[i]).padStart(7)} ${l}`).join("\n") : out.join("\n"); }
    case "cut": {
      const di = args.indexOf("-d"); const fi = args.indexOf("-f"); const delim = di >= 0 ? args[di + 1] : "\t"; const field = fi >= 0 ? parseInt(args[fi + 1]) : 1;
      const files = args.filter((_, i) => ![di, di + 1, fi, fi + 1].includes(i));
      return readSrc(files).split("\n").map((l) => l.split(delim)[field - 1] ?? "").join("\n");
    }
    case "chmod": {
      const [m, ...files] = args; if (!m || !files.length) throw new Err("chmod: missing operand. Usage: chmod 755 file | chmod +x file");
      for (const p of files) {
        const n = need(p);
        if (/^[0-7]{3}$/.test(m)) n.mode = octalToMode(m);
        else { const mt = m.match(/^([ugoa]*)([+-])([rwx]+)$/); if (!mt) throw new Err(`chmod: invalid mode: '${m}'`); const who = mt[1] || "a"; const arr = n.mode.split("");
          for (const w of who === "a" ? "ugo" : who) { const base = { u: 0, g: 3, o: 6 }[w as "u"]; for (const p2 of mt[3]) { const idx = base + "rwx".indexOf(p2); arr[idx] = mt[2] === "+" ? p2 : "-"; } } n.mode = arr.join(""); }
      }
      return "";
    }
    case "chown": { if (args.length < 2) throw new Err("chown: missing operand"); for (const p of args.slice(1)) need(p).owner = args[0].split(":")[0]; return "(simulated) ownership changed"; }
    case "diff": { if (rest.length < 2) throw new Err("diff: missing operand"); const a = (need(rest[0]).content ?? "").split("\n"); const b = (need(rest[1]).content ?? "").split("\n"); const out: string[] = []; a.forEach((l) => { if (!b.includes(l)) out.push("< " + l); }); b.forEach((l) => { if (!a.includes(l)) out.push("> " + l); }); return out.join("\n"); }
    case "du": { const n = need(rest[0] ?? "."); const sz = (x: FNode): number => x.type === "file" ? (x.content ?? "").length : 4096 + Object.values(x.children!).reduce((s, c) => s + sz(c), 0); return `${Math.ceil(sz(n) / 1024)}K\t${rest[0] ?? "."}`; }
    case "df": return "Filesystem  Size  Used Avail Use% Mounted on\n/dev/vda1    40G   12G   28G  30% /\ntmpfs       2.0G     0  2.0G   0% /tmp";
    case "ps": case "top": {
      const rows = sh.procs.filter((p) => !sh.killed.includes(p.pid)).sort((a, b) => (cmd === "top" ? b.cpu - a.cpu : a.pid - b.pid));
      return (cmd === "top" ? "top - load average: 2.41  Tasks: " + rows.length + "\n" : "") + "  PID USER     %CPU COMMAND\n" + rows.map((p) => `${String(p.pid).padStart(5)} ${p.user.padEnd(8)} ${p.cpu.toFixed(1).padStart(4)} ${p.cmd}`).join("\n");
    }
    case "kill": {
      const pid = parseInt(rest[0] ?? args[args.length - 1]); if (isNaN(pid)) throw new Err("kill: usage: kill PID");
      if (!sh.procs.find((p) => p.pid === pid) || sh.killed.includes(pid)) throw new Err(`kill: (${pid}) - No such process`);
      if (pid === 1) throw new Err("kill: (1) - Operation not permitted"); sh.killed.push(pid); return `(simulated) process ${pid} terminated`;
    }
    case "who": return "cyphra   pts/0   2026-11-08 08:00 (10.0.0.5)\nroot     pts/1   2026-11-08 02:16 (185.220.101.7)";
    case "id": return "uid=1000(cyphra) gid=1000(cyphra) groups=1000(cyphra),27(sudo),4(adm)";
    case "groups": return "cyphra sudo adm";
    case "ip": return "1: lo: <LOOPBACK,UP> mtu 65536\n    inet 127.0.0.1/8 scope host lo\n2: eth0: <BROADCAST,UP> mtu 1500\n    inet 10.0.0.23/24 brd 10.0.0.255 scope global eth0";
    case "ping": { const h = rest[0]; if (!h) throw new Err("ping: usage error: Destination address required"); if (sh.firewall.outbound.includes(h)) return `PING ${h}: blocked by simulated outbound firewall\n2 packets transmitted, 0 received, 100% packet loss`; return `PING ${h}: 56 data bytes\n64 bytes from ${h}: icmp_seq=1 ttl=64 time=0.42 ms\n64 bytes from ${h}: icmp_seq=2 ttl=64 time=0.39 ms\n--- ${h} ping statistics (simulated) ---\n2 packets transmitted, 2 received, 0% packet loss`; }
    case "ufw": {
      if (args.length === 1 && args[0] === "status") {
        const rows = [...sh.firewall.inbound.map((ip) => `Anywhere    DENY IN     ${ip}`), ...sh.firewall.outbound.map((ip) => `${ip}    DENY OUT    Anywhere`)];
        return "Status: active (simulated)\nTo          Action      From\n" + (rows.length ? rows.join("\n") : "No deny rules");
      }
      const inbound = args.length === 3 && args[0] === "deny" && args[1] === "from";
      const outbound = args.length === 4 && args[0] === "deny" && args[1] === "out" && args[2] === "to";
      if (!inbound && !outbound) throw new Err("ufw: usage: ufw deny from IP | ufw deny out to IP | ufw status");
      const ip = args[args.length - 1];
      if (!isIPv4(ip)) throw new Err(`ufw: invalid IPv4 address '${ip}'`);
      if (ip === GATEWAY_IP || ip === LAB_IP || ip === "127.0.0.1") {
        throw new Err(`⚠ ufw: refusing to block ${ip} — ${ip === GATEWAY_IP ? "that is your own router/gateway. Blocking it would cut off the whole lab network, including you." : "that is your own machine. You would lock yourself out."} Block the attacker's external IP instead. No rule was added.`);
      }
      const rules = inbound ? sh.firewall.inbound : sh.firewall.outbound;
      if (rules.includes(ip)) return "Skipping existing rule (simulated)";
      rules.push(ip);
      return `Rule added: DENY ${inbound ? "IN from" : "OUT to"} ${ip} (simulated)`;
    }
    case "ss": case "netstat": {
      const rows = [
        ["tcp", "0.0.0.0:22", "0.0.0.0:*", "LISTEN", "412/sshd"],
        ["tcp", "0.0.0.0:80", "0.0.0.0:*", "LISTEN", "2048/nginx"],
        ["tcp", "10.0.0.23:22", "10.0.0.5:51022", "ESTABLISHED", "412/sshd"],
        ...(sh.killed.includes(4444) || sh.firewall.inbound.includes(ATTACKER_IP) || sh.firewall.outbound.includes(ATTACKER_IP) ? [] : [["tcp", "0.0.0.0:4444", `${ATTACKER_IP}:6667`, "ESTABLISHED", "4444/nc"]]),
      ];
      return "Proto Local Address        Foreign Address       State        PID/Program\n" + rows.map((r) => r[0].padEnd(6) + r[1].padEnd(21) + r[2].padEnd(22) + r[3].padEnd(13) + r[4]).join("\n");
    }
    case "submit": { const fl = args[0]; if (!fl) throw new Err("submit: usage: submit CYPHRA{...}"); sh.submitted.push(fl); return /^CYPHRA\{.+\}$/.test(fl) ? `Flag received: ${fl} — verifying...` : "submit: flags look like CYPHRA{...}"; }
  }
  const close = COMMANDS.find((c) => c.startsWith(cmd.slice(0, 2)));
  const redir = cmd.match(/^(\w+)(>>?)(.*)$/);
  if (redir && COMMANDS.includes(redir[1])) throw new Err(`${cmd}: command not found. Add spaces around '${redir[2]}' — the text goes before it: ${redir[1]} ${redir[3] || "text"} ${redir[2]} filename`);
  throw new Err(`${cmd}: command not found${close ? `. Did you mean '${close}'?` : ". Type 'help' to list commands."}`);
}

function writeFile(sh: Shell, abs: string, text: string, append: boolean, label: string) {
  const [pp, nm] = parentOf(abs); const parent = getNode(sh.fs, pp);
  if (!parent || parent.type !== "dir") throw new Err(`cannot write '${label}': No such file or directory`);
  const ex = parent.children![nm];
  if (ex?.type === "dir") throw new Err(`'${label}': Is a directory`);
  if (ex) ex.content = append ? (ex.content ? ex.content + "\n" : "") + text : text;
  else parent.children![nm] = { type: "file", name: nm, content: text, mode: "rw-r--r--", owner: "cyphra" };
}

/** Execute a full line (supports ;, &&, |, >, >>). Returns records for each simple command. */
export function execute(sh: Shell, line: string): { output: string; records: CmdRecord[]; clear: boolean } {
  const trimmed = line.trim();
  if (!trimmed) return { output: "", records: [], clear: false };
  sh.history.push(trimmed);
  const records: CmdRecord[] = []; const outs: string[] = []; let clear = false;
  // ';' always runs the next command; '&&' stops its own chain after a failure.
  for (const group of trimmed.split(";")) {
    for (const seg0 of group.split("&&")) {
      const seg = seg0.trim();
      if (!seg) continue;
      let ok = true;
      let s = seg; let redirect: { path: string; append: boolean } | null = null;
      const m = s.match(/(>>?)\s*(\S+)\s*$/);
      if (m) { redirect = { path: m[2], append: m[1] === ">>" }; s = s.slice(0, m.index).trim(); }
      if (redirect && /^['"]/.test(redirect.path)) {
        // e.g. echo>'CYPHRA': the quoted text landed where the filename belongs.
        const cmd0 = tokenize(s)[0] ?? "echo";
        const msg = `${cmd0}: almost! The text goes before '${m![1]}' and the filename after it. Try: ${cmd0} ${redirect.path} ${m![1]} filename.txt`;
        records.push({ line: trimmed, cmd: cmd0, args: [], output: msg, ok: false }); outs.push(msg); break;
      }
      let stdin: string | null = null; let out = "";
      for (const part of s.split("|")) {
        const toks = tokenize(part.trim()); const [cmd, ...args] = toks;
        if (!cmd) { ok = false; out = "syntax error near '|'"; break; }
        const [rc, ra] = cmd === "sudo" && args[0] ? [args[0], args.slice(1)] : [cmd, args];
        try { out = run(sh, cmd, args, stdin); records.push({ line: trimmed, cmd: rc, args: ra, output: out, ok: true }); }
        catch (e) { ok = false; out = e instanceof Err ? e.message : "error"; records.push({ line: trimmed, cmd: rc, args: ra, output: out, ok: false }); break; }
        stdin = out;
      }
      if (ok && redirect) { try { writeFile(sh, normalize(redirect.path, sh.cwd), out, redirect.append, redirect.path); out = ""; } catch (e) { ok = false; out = (e as Error).message; } }
      if (out === "\u0000CLEAR") { clear = true; out = ""; }
      if (out) outs.push(out);
      if (!ok) break;
    }
  }
  return { output: outs.join("\n"), records, clear };
}

export function complete(sh: Shell, input: string): string {
  const toks = input.split(" "); const last = toks[toks.length - 1];
  if (toks.length === 1) { const m = COMMANDS.filter((c) => c.startsWith(last)); return m.length === 1 ? m[0] + " " : input; }
  const slash = last.lastIndexOf("/"); const dirPart = slash >= 0 ? last.slice(0, slash + 1) : ""; const base = last.slice(slash + 1);
  const dir = getNode(sh.fs, normalize(dirPart || ".", sh.cwd));
  if (!dir || dir.type !== "dir") return input;
  const m = Object.keys(dir.children!).filter((k) => k.startsWith(base) && (base.startsWith(".") || !k.startsWith(".")));
  if (m.length !== 1) return input;
  toks[toks.length - 1] = dirPart + m[0] + (dir.children![m[0]].type === "dir" ? "/" : " ");
  return toks.join(" ");
}

export const prompt = (sh: Shell) => `cyphra@linux:${displayPath(sh.cwd)}$`;
export { getNode, normalize };
