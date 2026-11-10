// Safe in-memory virtual filesystem. Never touches the host OS.
export type FNode = {
  type: "dir" | "file";
  name: string;
  mode: string; // e.g. "rwxr-xr-x"
  owner: string;
  content?: string;
  children?: Record<string, FNode>;
};

export const HOME = "/home/cyphra";

const f = (name: string, content: string, mode = "rw-r--r--", owner = "cyphra"): FNode => ({
  type: "file",
  name,
  content,
  mode,
  owner,
});
const d = (name: string, kids: FNode[] = [], mode = "rwxr-xr-x", owner = "cyphra"): FNode => ({
  type: "dir",
  name,
  mode,
  owner,
  children: Object.fromEntries(kids.map((k) => [k.name, k])),
});

const authLog = [
  "Nov 08 02:11:01 cyphra sshd[901]: Accepted password for cyphra from 10.0.0.5",
  "Nov 08 02:14:22 cyphra sshd[911]: FAILED password for root from 185.220.101.7",
  "Nov 08 02:14:25 cyphra sshd[912]: FAILED password for root from 185.220.101.7",
  "Nov 08 02:14:29 cyphra sshd[913]: FAILED password for admin from 185.220.101.7",
  "Nov 08 02:15:02 cyphra sshd[914]: FAILED password for root from 45.83.12.9",
  "Nov 08 02:16:40 cyphra sshd[915]: Accepted password for root from 185.220.101.7",
  "Nov 08 03:01:10 cyphra CRON[1001]: session opened for user root",
].join("\n");

/** Hidden flag files and the task that owns each. Other tasks' sandboxes never contain them. */
export const FLAG_FILES: Record<string, string> = {
  m10: "/opt/vault/.core/flag.txt",
  c2: "/challenges/hidden/.deep/.deeper/.flag",
  c5: "/challenges/evidence/.carved/deleted_note.txt",
};

export function createFS(taskId?: string): FNode {
  const root = buildFS();
  for (const [owner, path] of Object.entries(FLAG_FILES)) {
    if (owner === taskId) continue;
    const [pp, nm] = parentOf(path);
    const parent = getNode(root, pp);
    if (parent?.children) delete parent.children[nm];
  }
  return root;
}

function buildFS(): FNode {
  return d("/", [
    d("bin", [], "rwxr-xr-x", "root"),
    d("etc", [
      f("hostname", "cyphra-lab", "rw-r--r--", "root"),
      f("passwd", "root:x:0:0:root:/root:/bin/bash\ncyphra:x:1000:1000::/home/cyphra:/bin/bash", "rw-r--r--", "root"),
      f("shadow", "root:$6$cyphra$lockedhash:20000:0:99999:7:::\ncyphra:$6$cyphra$lockedhash:20000:0:99999:7:::", "rw-------", "root"),
    ], "rwxr-xr-x", "root"),
    d("tmp", [], "rwxrwxrwx", "root"),
    d("var", [
      d("log", [
        f("auth.log", authLog, "rw-r-----", "root"),
        f("syslog", "kernel: boot ok\nsystemd: started cron\nsystemd: started backdoor.service\nkernel: eth0 up", "rw-r-----", "root"),
        d("final", [
          f("breach.log", "02:16 root login from 185.220.101.7\n02:20 payload dropped in /opt/vault\n02:21 flag fragments split into /opt/vault/.core", "rw-r--r--", "root"),
        ], "rwxr-xr-x", "root"),
      ], "rwxr-xr-x", "root"),
    ], "rwxr-xr-x", "root"),
    d("opt", [
      d("vault", [
        f("readme.txt", "The core is hidden. Real operators look for dotfiles."),
        d(".core", [f("flag.txt", "CYPHRA{linux_master_2026}")]),
      ]),
    ], "rwxr-xr-x", "root"),
    d("home", [
      d("cyphra", [
        f(".bashrc", "# cyphra shell config\nexport PS1='cyphra@linux'"),
        f(".welcome", "Welcome, operator. Hidden files start with a dot."),
        f("notes.txt", "Mission briefings arrive at each workstation.\nStay curious."),
        d("documents", [
          d("reports", [f("q3.txt", "Quarterly report: all systems nominal.")]),
          d("archive", [d("2025", [f("old.txt", "archived data")])]),
        ]),
        d("investigation", [
          f("report.txt", "INCIDENT REPORT\nAnalyst: cyphra\nStatus: open\nSee evidence.log for details."),
          f("evidence.log", Array.from({ length: 20 }, (_, i) =>
            i === 0 ? "BEGIN EVIDENCE" : i === 19 ? "END: access code DELTA-7" : `entry ${i}: packet captured`).join("\n")),
          f(".hidden_clue", "Secret code: OMEGA-42"),
        ]),
        d("workspace", [
          f("draft.txt", "important draft"),
          f("temp.tmp", "junk"),
          d("old_empty"),
          d("backup"),
        ]),
        d("secure", [
          f("script.sh", "#!/bin/bash\necho deployed", "rw-r--r--"),
          f("private.key", "-----BEGIN KEY-----\nabc123\n-----END KEY-----", "rw-rw-rw-"),
        ]),
        d("logs", [
          f("app.log", "INFO start\nERROR disk\nINFO ok\nSUSPICIOUS login from 185.220.101.7\nERROR net\nSUSPICIOUS file upload"),
          f("web.log", "GET /\nGET /admin\nSUSPICIOUS GET /etc/passwd\nGET /"),
          f("users.txt", "zoe\nadam\nmike\nadam\nzoe\nbella"),
        ]),
      ]),
    ], "rwxr-xr-x", "root"),
    d("challenges", [
      d("logs", [f("auth.log", authLog)]),
      d("hidden", [d(".deep", [d(".deeper", [f(".flag", "CYPHRA{hidden_hunter}")])]), f("decoy.txt", "nothing here")]),
      d("perms", [f("passwords.db", "user:hash", "rwxrwxrwx"), f("run.sh", "#!/bin/bash", "rw-r--r--")]),
      d("evidence", [
        f("case.txt", "Case 0451: suspect laptop image."),
        f("timeline.csv", "time,event\n02:16,login\n02:20,exfil"),
        d(".carved", [f("deleted_note.txt", "Evidence flag: CYPHRA{forensics_pro}")]),
      ]),
      d("passwords", [
        f("users.csv", "alice,Tr0ub4dor&3xQ!\nbob,123456\ncarol,password\ndave,K#9vL!2mQz@7\neve,qwerty"),
        f("README", "Find accounts using weak passwords and write their names to ~/weak.txt"),
      ]),
    ], "rwxr-xr-x", "root"),
  ], "rwxr-xr-x", "root");
}

export function normalize(path: string, cwd: string): string {
  let p = path.replace(/^~(?=\/|$)/, HOME);
  if (!p.startsWith("/")) p = (cwd === "/" ? "" : cwd) + "/" + p;
  const out: string[] = [];
  for (const part of p.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") out.pop();
    else out.push(part);
  }
  return "/" + out.join("/");
}

export function getNode(root: FNode, abs: string): FNode | null {
  if (abs === "/") return root;
  let cur: FNode | undefined = root;
  for (const part of abs.split("/").filter(Boolean)) {
    if (!cur || cur.type !== "dir") return null;
    cur = cur.children![part];
  }
  return cur ?? null;
}

export function parentOf(abs: string): [string, string] {
  const i = abs.lastIndexOf("/");
  return [abs.slice(0, i) || "/", abs.slice(i + 1)];
}

export function clone(n: FNode): FNode {
  return JSON.parse(JSON.stringify(n));
}

export function displayPath(abs: string) {
  return abs === HOME ? "~" : abs.startsWith(HOME + "/") ? "~" + abs.slice(HOME.length) : abs;
}
