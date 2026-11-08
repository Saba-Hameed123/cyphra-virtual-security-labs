import { useMemo, useState } from "react";
import * as Icons from "lucide-react";
import { ArrowLeft, Play, Star, Search, Lock, CheckCircle2, Printer, Download } from "lucide-react";
import { useGame, type Screen } from "@/game/store";
import { CHALLENGES, MISSIONS, type Task } from "@/game/missions";
import { ACHIEVEMENTS, RANKS, certificateUnlocked, rankFor } from "@/game/progress";
import { CATEGORIES, LIBRARY } from "@/game/library";
import { Logo, LogoMark } from "./Logo";

export function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  const go = useGame((s) => s.go);
  return (
    <div className="cyber-grid min-h-screen">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b bg-background/80 px-4 py-3 backdrop-blur md:px-8">
        <button onClick={() => go("menu")} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4" /> Menu</button>
        <h1 className="font-display text-lg font-bold tracking-[0.25em]">{title}</h1>
        <LogoMark size={28} />
      </header>
      <main className="mx-auto max-w-6xl p-4 md:p-8">{children}</main>
    </div>
  );
}

const Panel = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => <div className={"glass rounded-xl p-5 " + className}>{children}</div>;

export function MainMenu() {
  const { progress, go, newGame, openTerminal } = useGame();
  const [confirm, setConfirm] = useState(false);
  const [name, setName] = useState("");
  const items: [string, () => void, boolean?][] = [
    ["Start New Game", () => setConfirm(true)],
    ["Continue Game", () => go("lab"), !progress],
    ["Learn Mode", () => openTerminal(null, { learn: true })],
    ["Mission Selection", () => go("missions")],
    ["Cyber Challenges", () => go("challenges")],
    ["Command Library", () => go("library")],
    ["Player Dashboard", () => go("dashboard")],
    ["Achievements", () => go("achievements")],
    ["Leaderboard", () => go("leaderboard")],
    ["Settings", () => go("settings")],
    ["About", () => go("about")],
  ];
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="cyber-grid animate-drift absolute -inset-y-12 inset-x-0" />
      <div className="pointer-events-none absolute inset-0">
        {Array.from({ length: 24 }, (_, i) => (
          <span key={i} className="animate-rise absolute block h-1 w-1 rounded-full bg-primary" style={{ left: `${(i * 37) % 100}%`, animationDuration: `${8 + (i % 7) * 2}s`, animationDelay: `${-i * 1.3}s`, opacity: 0.5 }} />
        ))}
      </div>
      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-10 p-6 md:grid-cols-2">
        <div>
          <Logo size={72} />
          <p className="mt-8 max-w-md text-muted-foreground">A 3D cybersecurity academy. Walk the lab, jack into terminals, and learn real Linux skills through {MISSIONS.length} missions and {CHALLENGES.length} live-fire challenges — all inside a safe simulation.</p>
          {progress && <p className="mt-4 font-mono text-sm text-green">Saved operator: {progress.name} · {progress.xp} XP · {rankFor(progress.xp).name}</p>}
        </div>
        <nav className="glass clip-corner space-y-1 p-4">
          {items.map(([label, fn, disabled]) => (
            <button key={label} disabled={disabled} onClick={fn} className="group flex w-full items-center justify-between rounded px-4 py-2.5 text-left font-display tracking-wider transition hover:bg-primary/10 hover:text-primary disabled:opacity-30">
              {label}<span className="font-mono text-xs opacity-0 group-hover:opacity-100">&gt;_</span>
            </button>
          ))}
        </nav>
      </div>
      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur">
          <form className="glass w-full max-w-sm space-y-4 rounded-xl p-6" onSubmit={(e) => { e.preventDefault(); newGame(name.trim()); }}>
            <h2 className="font-display text-xl font-bold">New operator</h2>
            {progress && <p className="rounded bg-destructive/10 p-2 text-sm text-destructive">This replaces your saved progress ({progress.xp} XP).</p>}
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="Operator name" className="w-full rounded border bg-background px-3 py-2 outline-none focus:border-primary" />
            <div className="flex gap-2"><button className="flex-1 rounded bg-primary py-2 font-bold text-primary-foreground">Start</button><button type="button" onClick={() => setConfirm(false)} className="flex-1 rounded border py-2">Cancel</button></div>
          </form>
        </div>
      )}
    </div>
  );
}

function needProfile(progress: unknown, go: (s: Screen) => void) {
  if (progress) return null;
  return <Panel><p>No operator profile yet.</p><button onClick={() => go("menu")} className="mt-3 rounded bg-primary px-4 py-2 text-primary-foreground">Create one from Start New Game</button></Panel>;
}

export function Dashboard() {
  const { progress, go, openTerminal } = useGame();
  if (!progress) return <Shell title="DASHBOARD">{needProfile(progress, go)}</Shell>;
  const rk = rankFor(progress.xp);
  const mDone = MISSIONS.filter((m) => progress.done[m.id]).length; const cDone = CHALLENGES.filter((c) => progress.done[c.id]).length;
  const hintsUsed = Object.values(progress.hints).reduce((a, b) => a + b, 0);
  const next = MISSIONS.find((m) => !progress.done[m.id]);
  return (
    <Shell title="DASHBOARD">
      <div className="grid gap-4 md:grid-cols-3">
        <Panel className="md:col-span-2">
          <div className="font-mono text-xs text-primary">WELCOME BACK</div>
          <h2 className="font-display text-3xl font-bold">{progress.name}</h2>
          <div className="mt-2 text-lg text-green">{rk.name}</div>
          <div className="mt-3 h-3 overflow-hidden rounded bg-muted"><div className="h-full bg-gradient-to-r from-primary to-accent transition-all duration-700" style={{ width: `${rk.pct * 100}%` }} /></div>
          <div className="mt-1 font-mono text-xs text-muted-foreground">{progress.xp} XP {rk.next ? `· ${rk.toNext} XP to ${rk.next.name}` : "· max rank"}</div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => go("lab")} className="flex items-center gap-2 rounded bg-primary px-4 py-2 font-bold text-primary-foreground"><Play className="h-4 w-4" /> Enter the lab</button>
            {next && <button onClick={() => openTerminal(next.id)} className="rounded border px-4 py-2 hover:border-primary">Continue: {next.title}</button>}
            {certificateUnlocked(progress) && <button onClick={() => go("certificate")} className="rounded border border-green px-4 py-2 text-green">View certificate</button>}
          </div>
        </Panel>
        <Panel>
          <div className="font-mono text-xs text-muted-foreground">LEARNING STATS</div>
          {[["Missions", `${mDone}/${MISSIONS.length}`], ["Challenges", `${cDone}/${CHALLENGES.length}`], ["Achievements", `${Object.keys(progress.achievements).length}/${ACHIEVEMENTS.length}`], ["Commands run", progress.commandsRun], ["Hints used", hintsUsed], ["Overall", `${Math.round(((mDone + cDone) / (MISSIONS.length + CHALLENGES.length)) * 100)}%`]].map(([k, v]) => (
            <div key={k} className="flex justify-between border-b py-2 text-sm last:border-0"><span className="text-muted-foreground">{k}</span><b>{v}</b></div>
          ))}
        </Panel>
        <Panel className="md:col-span-2">
          <div className="mb-3 font-mono text-xs text-muted-foreground">MISSION SCORES</div>
          <div className="grid gap-2 sm:grid-cols-2">{MISSIONS.map((m) => <div key={m.id} className="flex justify-between rounded border px-3 py-2 text-sm"><span>{m.index}. {m.title}</span><span className={progress.done[m.id] ? "text-green" : "text-muted-foreground"}>{progress.done[m.id] ? `${progress.done[m.id].score} XP` : "—"}</span></div>)}</div>
        </Panel>
        <Panel>
          <div className="mb-3 font-mono text-xs text-muted-foreground">RECENT REWARDS</div>
          {progress.recent.length ? progress.recent.map((r, i) => <div key={i} className="flex justify-between py-1 text-sm"><span className="truncate pr-2">{r.text}</span><b className={r.xp < 0 ? "text-destructive" : "text-green"}>{r.xp > 0 ? "+" : ""}{r.xp}</b></div>) : <p className="text-sm text-muted-foreground">Complete objectives to earn XP.</p>}
        </Panel>
      </div>
    </Shell>
  );
}

function TaskGrid({ tasks }: { tasks: Task[] }) {
  const { progress, openTerminal, go } = useGame();
  if (!progress) return needProfile(progress, go);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {tasks.map((t) => {
        const d = progress.done[t.id]; const n = t.objectives.filter((o) => progress.doneObjectives.includes(o.id)).length;
        return (
          <Panel key={t.id} className={d ? "border-green/40" : ""}>
            <div className="flex items-start justify-between">
              <div><div className="font-mono text-xs text-primary">{t.kind === "mission" ? `MISSION ${t.index}` : `CHALLENGE ${t.index}`} · {t.room}</div><h3 className="font-display text-xl font-bold">{t.title}</h3></div>
              {d && <CheckCircle2 className="h-6 w-6 text-green" />}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{t.story}</p>
            <div className="mt-3 h-1.5 overflow-hidden rounded bg-muted"><div className="h-full bg-green" style={{ width: `${(n / t.objectives.length) * 100}%` }} /></div>
            <div className="mt-3 flex items-center justify-between text-xs"><span className="text-muted-foreground">{n}/{t.objectives.length} objectives · hints {progress.hints[t.id] ?? 0}/3</span>
              <button onClick={() => openTerminal(t.id)} className="rounded bg-primary px-3 py-1.5 font-bold text-primary-foreground">{d ? "Replay" : "Launch terminal"}</button></div>
          </Panel>
        );
      })}
    </div>
  );
}
export const MissionsScreen = () => <Shell title="MISSIONS"><p className="mb-4 text-sm text-muted-foreground">Launch any mission here, or find its workstation in the 3D lab.</p><TaskGrid tasks={MISSIONS} /></Shell>;
export const ChallengesScreen = () => <Shell title="CYBER CHALLENGES"><p className="mb-4 text-sm text-muted-foreground">Isolated, simulated scenarios. +150 XP each, +50 for hidden flags.</p><TaskGrid tasks={CHALLENGES} /></Shell>;

export function LibraryScreen() {
  const { progress, toggleFav, openTerminal } = useGame();
  const [q, setQ] = useState(""); const [cat, setCat] = useState("All"); const [favOnly, setFavOnly] = useState(false);
  const list = useMemo(() => LIBRARY.filter((c) => (cat === "All" || c.cat === cat) && (!favOnly || progress?.favorites.includes(c.cmd)) && (c.cmd + c.explain).toLowerCase().includes(q.toLowerCase())), [q, cat, favOnly, progress]);
  return (
    <Shell title="COMMAND LIBRARY">
      <div className="mb-4 flex flex-wrap gap-2">
        <label className="glass flex flex-1 items-center gap-2 rounded px-3"><Search className="h-4 w-4 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search commands" className="w-full bg-transparent py-2 outline-none" /></label>
        <button onClick={() => setFavOnly(!favOnly)} className={"rounded border px-3 " + (favOnly ? "border-primary text-primary" : "")}><Star className="h-4 w-4" /></button>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">{["All", ...CATEGORIES].map((c) => <button key={c} onClick={() => setCat(c)} className={"rounded-full border px-3 py-1 text-xs " + (cat === c ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground")}>{c}</button>)}</div>
      <div className="grid gap-3 md:grid-cols-2">
        {list.map((c) => (
          <Panel key={c.cmd}>
            <div className="flex items-center justify-between"><h3 className="font-mono text-xl text-primary">{c.cmd}</h3>
              <div className="flex items-center gap-2"><span className="rounded border px-2 text-[10px] text-muted-foreground">{c.level}</span>
                {progress && <button aria-label="Favorite" onClick={() => toggleFav(c.cmd)}><Star className={"h-4 w-4 " + (progress.favorites.includes(c.cmd) ? "fill-primary text-primary" : "text-muted-foreground")} /></button>}</div></div>
            <div className="text-[10px] text-muted-foreground">{c.cat}</div>
            <p className="mt-2 text-sm">{c.explain}</p>
            <pre className="mt-2 rounded bg-background p-2 font-mono text-xs"><span className="text-muted-foreground">syntax </span>{c.syntax}{"\n"}<span className="text-green">$ </span>{c.example}{"\n"}<span className="text-muted-foreground">{c.output}</span></pre>
            <button onClick={() => openTerminal(null, { learn: true, prefill: c.example })} className="mt-3 rounded border border-primary px-3 py-1 text-xs text-primary hover:bg-primary/10">Try Command</button>
          </Panel>
        ))}
      </div>
    </Shell>
  );
}

export function AchievementsScreen() {
  const { progress } = useGame();
  return (
    <Shell title="ACHIEVEMENTS">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ACHIEVEMENTS.map((a) => {
          const Ic = (Icons as unknown as Record<string, Icons.LucideIcon>)[a.icon] ?? Icons.Award; const got = progress?.achievements[a.id];
          return (
            <Panel key={a.id} className={got ? "glow" : "opacity-60"}>
              <div className={"mb-3 inline-flex rounded-lg border p-3 " + (got ? "border-primary text-primary" : "text-muted-foreground")}>{got ? <Ic className="h-7 w-7" /> : <Lock className="h-7 w-7" />}</div>
              <h3 className="font-display font-bold">{a.name}</h3><p className="text-sm text-muted-foreground">{a.desc}</p>
              {got && <p className="mt-2 font-mono text-[10px] text-green">UNLOCKED {new Date(got).toLocaleDateString()}</p>}
            </Panel>
          );
        })}
      </div>
    </Shell>
  );
}

export function LeaderboardScreen() {
  const { progress } = useGame(); const [tab, setTab] = useState("Overall");
  const rows = progress ? [{ name: progress.name, xp: progress.xp, missions: MISSIONS.filter((m) => progress.done[m.id]).length, ch: CHALLENGES.filter((m) => progress.done[m.id]).length, ach: Object.keys(progress.achievements).length }] : [];
  return (
    <Shell title="LEADERBOARD">
      <div className="mb-4 rounded border border-accent/50 bg-accent/10 p-3 text-sm"><b className="text-accent">LOCAL</b> — Online multiplayer isn't connected yet, so this board only shows profiles saved on this device. No online players are shown.</div>
      <div className="mb-3 flex flex-wrap gap-2">{["Overall", "Highest XP", "Most Missions", "Top Challenges"].map((t) => <button key={t} onClick={() => setTab(t)} className={"rounded-full border px-3 py-1 text-xs " + (tab === t ? "border-primary text-primary" : "")}>{t}</button>)}</div>
      <Panel>
        <table className="w-full text-sm"><thead className="text-left font-mono text-xs text-muted-foreground"><tr><th>#</th><th>Player</th><th>Rank</th><th>XP</th><th>Missions</th><th>Challenges</th><th>Badges</th></tr></thead>
          <tbody>{rows.length ? rows.map((r, i) => <tr key={i} className="border-t"><td className="py-2">{i + 1}</td><td>{r.name}</td><td>{rankFor(r.xp).name}</td><td>{r.xp}</td><td>{r.missions}</td><td>{r.ch}</td><td>{r.ach}</td></tr>) : <tr><td colSpan={7} className="py-4 text-muted-foreground">No local profiles yet.</td></tr>}</tbody></table>
      </Panel>
    </Shell>
  );
}

export function SettingsScreen() {
  const { settings, setSettings, reset, progress } = useGame(); const [confirm, setConfirm] = useState(false);
  return (
    <Shell title="SETTINGS">
      <div className="grid gap-4 md:grid-cols-2">
        <Panel className="space-y-4">
          <label className="flex items-center justify-between"><span>Sound effects</span><input type="checkbox" checked={settings.sound} onChange={(e) => setSettings({ sound: e.target.checked })} className="h-5 w-5 accent-primary" /></label>
          <label className="block">Mouse sensitivity: {settings.mouseSens.toFixed(1)}<input type="range" min={0.2} max={3} step={0.1} value={settings.mouseSens} onChange={(e) => setSettings({ mouseSens: +e.target.value })} className="w-full accent-primary" /></label>
          <label className="block">Movement speed: {settings.moveSpeed.toFixed(1)}<input type="range" min={0.5} max={2} step={0.1} value={settings.moveSpeed} onChange={(e) => setSettings({ moveSpeed: +e.target.value })} className="w-full accent-primary" /></label>
          <div className="flex items-center justify-between"><span>Graphics quality</span><div className="flex gap-1">{(["low", "high"] as const).map((q) => <button key={q} onClick={() => setSettings({ quality: q })} className={"rounded border px-3 py-1 text-sm " + (settings.quality === q ? "border-primary text-primary" : "")}>{q}</button>)}</div></div>
          <button onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())} className="w-full rounded border py-2 hover:border-primary">Toggle fullscreen</button>
        </Panel>
        <Panel>
          <h3 className="mb-2 font-display font-bold">Controls</h3>
          <ul className="space-y-1 font-mono text-sm text-muted-foreground">
            <li>WASD / Arrows — move</li><li>Mouse — look (click to lock)</li><li>Shift — sprint</li><li>E — use terminal</li><li>ESC — pause / close terminal</li><li>Tab — autocomplete · ↑↓ history</li><li>Touch: d-pad, drag right side to look, E button</li>
          </ul>
          <div className="mt-6 border-t pt-4">
            {!confirm ? <button disabled={!progress} onClick={() => setConfirm(true)} className="rounded border border-destructive px-4 py-2 text-destructive disabled:opacity-40">Reset progress</button>
              : <div className="space-y-2"><p className="text-sm">Delete all XP, missions and achievements?</p><div className="flex gap-2"><button onClick={() => { reset(); setConfirm(false); }} className="rounded bg-destructive px-4 py-2 text-destructive-foreground">Yes, reset</button><button onClick={() => setConfirm(false)} className="rounded border px-4 py-2">Cancel</button></div></div>}
          </div>
        </Panel>
      </div>
    </Shell>
  );
}

export const AboutScreen = () => (
  <Shell title="ABOUT">
    <Panel className="space-y-3">
      <Logo size={56} />
      <p>CYPHRA is an educational cybersecurity game. Every terminal, file, process and network connection is simulated in your browser — nothing runs on your real computer.</p>
      <p className="text-muted-foreground">Ranks: {RANKS.map((r) => `${r.name} (${r.min}+)`).join(" · ")}</p>
      <p className="text-muted-foreground">Progress is saved on this device. Online leaderboards and multiplayer are not connected yet.</p>
    </Panel>
  </Shell>
);

function hash(s: string) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36).toUpperCase(); }

export function CertificateScreen() {
  const { progress, go, save } = useGame();
  if (!progress) return <Shell title="CERTIFICATE">{needProfile(progress, go)}</Shell>;
  if (!certificateUnlocked(progress)) return <Shell title="CERTIFICATE"><Panel><Lock className="mb-2 h-6 w-6 text-muted-foreground" />Complete all {MISSIONS.length} main missions to unlock your certificate ({MISSIONS.filter((m) => progress.done[m.id]).length}/{MISSIONS.length} done).</Panel></Shell>;
  const certId = progress.certId ?? `CYP-${hash(progress.name + progress.created)}-${new Date().getFullYear()}`;
  if (!progress.certId) save({ ...progress, certId });
  const dateDone = new Date(Math.max(...MISSIONS.map((m) => progress.done[m.id].at))).toLocaleDateString(undefined, { dateStyle: "long" });
  const rk = rankFor(progress.xp).name;
  async function pdf() {
    const { jsPDF } = await import("jspdf");
    const d = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    d.setFillColor(7, 11, 20); d.rect(0, 0, 297, 210, "F");
    d.setDrawColor(0, 229, 255); d.setLineWidth(1.2); d.rect(10, 10, 277, 190);
    d.setTextColor(0, 229, 255); d.setFontSize(34); d.text("CYPHRA", 148.5, 42, { align: "center" });
    d.setFontSize(9); d.text("DECODE. EXECUTE. DOMINATE.", 148.5, 50, { align: "center" });
    d.setTextColor(229, 231, 235); d.setFontSize(16); d.text("CERTIFICATE OF COMPLETION — LINUX & CYBERSECURITY FUNDAMENTALS", 148.5, 72, { align: "center" });
    d.setFontSize(12); d.setTextColor(148, 163, 184); d.text("This certifies that", 148.5, 90, { align: "center" });
    d.setTextColor(0, 255, 156); d.setFontSize(30); d.text(progress!.name, 148.5, 108, { align: "center" });
    d.setTextColor(229, 231, 235); d.setFontSize(12);
    d.text(`completed all ${MISSIONS.length} CYPHRA main missions on ${dateDone}`, 148.5, 122, { align: "center" });
    d.text(`Total XP: ${progress!.xp}    Final rank: ${rk}`, 148.5, 134, { align: "center" });
    d.setFontSize(8); d.setTextColor(148, 163, 184); d.text(MISSIONS.map((m) => m.title).join(" · "), 148.5, 150, { align: "center", maxWidth: 250 });
    d.setFontSize(10); d.text(`Certificate ID: ${certId}`, 148.5, 185, { align: "center" });
    d.save(`CYPHRA-certificate-${certId}.pdf`);
  }
  return (
    <Shell title="CERTIFICATE">
      <div id="cert" className="glass glow mx-auto max-w-4xl rounded-xl border-2 border-primary p-10 text-center print:bg-background">
        <div className="flex justify-center"><Logo size={56} /></div>
        <div className="mt-6 font-mono text-xs tracking-[0.3em] text-muted-foreground">CERTIFICATE OF COMPLETION</div>
        <h2 className="mt-2 font-display text-2xl">Linux & Cybersecurity Fundamentals</h2>
        <p className="mt-6 text-muted-foreground">This certifies that</p>
        <div className="font-display text-5xl font-bold text-green">{progress.name}</div>
        <p className="mt-4">completed all {MISSIONS.length} CYPHRA main missions on {dateDone}</p>
        <div className="mt-6 flex justify-center gap-10 font-mono text-sm"><div>TOTAL XP<br /><b className="text-primary">{progress.xp}</b></div><div>FINAL RANK<br /><b className="text-primary">{rk}</b></div><div>MISSIONS<br /><b className="text-primary">{MISSIONS.length}/{MISSIONS.length}</b></div></div>
        <p className="mt-6 text-xs text-muted-foreground">{MISSIONS.map((m) => m.title).join(" · ")}</p>
        <p className="mt-6 font-mono text-xs">ID: {certId}</p>
      </div>
      <div className="mt-4 flex justify-center gap-2 print:hidden">
        <button onClick={() => window.print()} className="flex items-center gap-2 rounded border px-4 py-2"><Printer className="h-4 w-4" /> Print</button>
        <button onClick={pdf} className="flex items-center gap-2 rounded bg-primary px-4 py-2 font-bold text-primary-foreground"><Download className="h-4 w-4" /> Save as PDF</button>
      </div>
    </Shell>
  );
}
