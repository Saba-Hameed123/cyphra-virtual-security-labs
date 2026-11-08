import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Circle, Lightbulb, X, Lock, Trophy } from "lucide-react";
import { complete, execute, newShell, prompt, type Shell } from "@/game/terminal";
import { taskById } from "@/game/missions";
import { HINT_COST, XP, tierXP } from "@/game/progress";
import { useGame } from "@/game/store";
import { sfx } from "@/game/audio";

// One sandbox shell per task for the session. Restart Mission clears it.
const shells = new Map<string, Shell>();
export const resetShell = (id: string) => shells.delete(id);
const shellFor = (id: string) => { if (!shells.has(id)) shells.set(id, newShell()); return shells.get(id)!; };

type Line = { kind: "in" | "out" | "err" | "sys" | "ok"; text: string };

export function TerminalPanel() {
  const { terminal, closeTerminal, progress, completeObjectives, countCommand, takeHint } = useGame();
  const task = terminal.taskId ? taskById(terminal.taskId) : null;
  const key = terminal.learn || !task ? "__learn" : task.id;
  const sh = shellFor(key);
  const [lines, setLines] = useState<Line[]>([]);
  const [input, setInput] = useState("");
  const [hIdx, setHIdx] = useState<number | null>(null);
  const [confirmHint, setConfirmHint] = useState(false);
  const inRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLines([
      { kind: "sys", text: "CYPHRA secure shell v2.6 — simulated environment. Nothing here touches your real computer." },
      { kind: "sys", text: terminal.learn ? "LEARN MODE: experiment freely. No XP, no mission progress." : task ? `Mission loaded: ${task.title}. Type 'help' for commands.` : "" },
    ]);
    setInput(terminal.prefill ?? "");
    setTimeout(() => inRef.current?.focus(), 50);
  }, [key, terminal.prefill, terminal.learn, task]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [lines]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); closeTerminal(); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [closeTerminal]);

  const done = progress?.doneObjectives ?? [];
  const hintLevel = task ? progress?.hints[task.id] ?? 0 : 0;
  const finished = task && progress?.done[task.id];

  function submit() {
    const line = input; setInput(""); setHIdx(null);
    const p = prompt(sh);
    const res = execute(sh, line);
    const newLines: Line[] = res.clear ? [] : [...lines, { kind: "in", text: `${p} ${line}` }];
    const anyErr = res.records.some((r) => !r.ok);
    if (res.output) newLines.push({ kind: anyErr ? "err" : "out", text: res.output });
    if (!terminal.learn && task && progress && res.records.length) {
      countCommand();
      const pending = task.objectives.filter((o) => !done.includes(o.id));
      const hit = pending.filter((o) => res.records.some((r) => { try { return o.check(r, sh); } catch { return false; } })).map((o) => o.id);
      if (hit.length) { completeObjectives(task.id, hit); hit.forEach((id) => newLines.push({ kind: "ok", text: `✔ Objective complete: ${task.objectives.find((o) => o.id === id)!.text}` })); }
      else if (anyErr) { sfx("bad"); newLines.push({ kind: "sys", text: "Tip: check spelling and paths. Use 'ls' to see what's here, 'man <cmd>' for usage, or Get Hint." }); }
      else if (task.kind === "mission" && pending.length) newLines.push({ kind: "sys", text: `No objective matched. Next up: ${pending[0].text}` });
      // flag submitted wrong
      const sub = res.records.find((r) => r.cmd === "submit" && r.ok);
      if (sub && !hit.length) newLines.push({ kind: "err", text: "✖ Flag rejected. Keep investigating." });
    } else if (anyErr) sfx("bad");
    setLines(newLines);
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Enter") submit();
    else if (e.key === "Tab") { e.preventDefault(); setInput(complete(sh, input)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); const i = hIdx === null ? sh.history.length - 1 : Math.max(0, hIdx - 1); if (sh.history[i] !== undefined) { setHIdx(i); setInput(sh.history[i]); } }
    else if (e.key === "ArrowDown") { e.preventDefault(); if (hIdx === null) return; const i = hIdx + 1; if (i >= sh.history.length) { setHIdx(null); setInput(""); } else { setHIdx(i); setInput(sh.history[i]); } }
    else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); setLines([]); }
  }

  function getHint() {
    if (!task) return;
    const nextCost = HINT_COST[hintLevel];
    if (hintLevel >= 3) return;
    if (nextCost > 0 && !confirmHint) { setConfirmHint(true); return; }
    setConfirmHint(false); takeHint(task.id);
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/80 p-2 backdrop-blur-sm md:p-6">
      <div className="glass flex h-full w-full max-w-7xl flex-col overflow-hidden rounded-xl md:flex-row">
        {task && !terminal.learn && (
          <aside className="flex max-h-[42%] w-full flex-col gap-4 overflow-y-auto border-b p-5 md:max-h-none md:w-[380px] md:border-r md:border-b-0">
            <div>
              <div className="font-mono text-xs text-primary">{task.kind === "mission" ? `MISSION ${String(task.index).padStart(2, "0")}` : `CHALLENGE ${task.index}`} · {task.room}</div>
              <h2 className="mt-1 font-display text-2xl font-bold">{task.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{task.story}</p>
            </div>
            <div className="rounded-md border bg-muted/40 p-3 text-sm"><span className="font-mono text-xs text-green">INSTRUCTIONS</span><p className="mt-1">{task.instructions}</p></div>
            <div>
              <div className="mb-2 font-mono text-xs text-muted-foreground">OBJECTIVES</div>
              <ul className="space-y-2">
                {task.objectives.map((o) => (
                  <li key={o.id} className="flex items-start gap-2 text-sm">
                    {done.includes(o.id) ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
                    <span className={done.includes(o.id) ? "text-muted-foreground line-through" : ""}>{o.text}</span>
                    <span className="ml-auto font-mono text-xs text-primary">+{o.optional ? XP.optional : tierXP(o.tier)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="text-xs text-muted-foreground"><b className="text-foreground">You'll learn:</b> {task.outcomes.join(" · ")}</div>
            <div className="rounded-md border p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-mono text-xs text-accent"><Lightbulb className="h-4 w-4" /> HINTS {hintLevel}/3</span>
                {hintLevel < 3 && (
                  <button onClick={getHint} className="rounded border border-accent/50 px-2 py-1 text-xs text-accent hover:bg-accent/10">
                    Get Hint {hintLevel + 1} {HINT_COST[hintLevel] ? `(-${HINT_COST[hintLevel]} XP)` : "(free)"}
                  </button>
                )}
              </div>
              {confirmHint && (
                <div className="mt-2 rounded bg-destructive/10 p-2 text-xs">
                  This hint costs {HINT_COST[hintLevel]} XP and removes the +{XP.noHint} no-hint bonus.
                  <div className="mt-2 flex gap-2"><button onClick={getHint} className="rounded bg-destructive px-2 py-1 text-destructive-foreground">Confirm</button><button onClick={() => setConfirmHint(false)} className="rounded border px-2 py-1">Cancel</button></div>
                </div>
              )}
              {task.hints.slice(0, hintLevel).map((h, i) => <p key={i} className="mt-2 border-l-2 border-accent pl-2 font-mono text-xs">L{i + 1}: {h}</p>)}
              {hintLevel === 0 && <p className="mt-2 text-xs text-muted-foreground">Finish without hints for +{XP.noHint} XP.</p>}
            </div>
            {finished && (
              <div className="glow-green rounded-md border border-green/50 bg-green/10 p-3 text-sm">
                <div className="flex items-center gap-2 font-bold text-green"><Trophy className="h-4 w-4" /> {task.kind === "mission" ? "Mission" : "Challenge"} complete</div>
                <p className="mt-1 text-muted-foreground">Score {finished.score} XP · {finished.hints} hints used. Press ESC to return to the lab.</p>
              </div>
            )}
          </aside>
        )}
        <section className="flex min-h-0 flex-1 flex-col bg-background/90 scanlines" onClick={() => inRef.current?.focus()}>
          <div className="flex items-center justify-between border-b px-4 py-2">
            <span className="font-mono text-xs text-primary">cyphra@linux — {terminal.learn ? "learn-mode" : task?.id ?? "sandbox"}</span>
            <button onClick={closeTerminal} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /> ESC</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4 font-mono text-[13px] leading-relaxed">
            {lines.map((l, i) => (
              <pre key={i} className={"whitespace-pre-wrap break-words " + { in: "text-foreground", out: "text-muted-foreground", err: "text-destructive", sys: "text-accent", ok: "text-green" }[l.kind]}>{l.text}</pre>
            ))}
            <div className="flex items-center gap-2" ref={endRef}>
              <span className="shrink-0 text-green">{prompt(sh)}</span>
              <input ref={inRef} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKey} spellCheck={false} autoCapitalize="off" autoComplete="off" aria-label="Terminal input" className="flex-1 bg-transparent text-foreground caret-primary outline-none" />
            </div>
          </div>
          <div className="flex items-center gap-2 border-t px-4 py-1.5 font-mono text-[10px] text-muted-foreground"><Lock className="h-3 w-3" /> Sandboxed · Tab autocomplete · ↑↓ history · pipes | · redirect &gt; &gt;&gt; · chain &&</div>
        </section>
      </div>
    </div>
  );
}
