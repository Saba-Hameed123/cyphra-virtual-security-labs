import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Circle, Lightbulb, X, Lock, Trophy, ChevronDown, ChevronUp, HelpCircle, RotateCcw } from "lucide-react";
import { complete, execute, newShell, prompt, COMMANDS, type Shell } from "@/game/terminal";
import { taskById } from "@/game/missions";
import { HINT_COST, XP, tierXP } from "@/game/progress";
import { LIBRARY } from "@/game/library";
import { SCENARIOS } from "@/game/scenarios";
import { objectiveHints } from "@/game/objectiveHints";
import { useGame } from "@/game/store";
import { sfx } from "@/game/audio";

// One sandbox shell per task (and per review run) for the session. Restart Mission clears it.
const shells = new Map<string, Shell>();
export const resetShell = (id: string) => { shells.delete(id); shells.delete("review:" + id); };
const shellFor = (key: string, taskId?: string) => { if (!shells.has(key)) shells.set(key, newShell(taskId)); return shells.get(key)!; };

type Line = { kind: "in" | "out" | "err" | "sys" | "ok"; text: string };
const HINT_LABEL = ["Nudge", "Pattern", "Answer"];
const STUCK_AFTER = 3;

export function TerminalPanel() {
  const { terminal, closeTerminal, progress, completeObjectives, countCommand, takeHint, save, toast } = useGame();
  const task = terminal.taskId ? taskById(terminal.taskId) : null;
  const review = !!task && terminal.review && !terminal.learn;
  const key = terminal.learn || !task ? "__learn" : review ? "review:" + task.id : task.id;
  const sh = shellFor(key, terminal.learn || !task ? undefined : task.id);
  const [lines, setLines] = useState<Line[]>([]);
  const [input, setInput] = useState("");
  const [hIdx, setHIdx] = useState<number | null>(null);
  const [confirmHint, setConfirmHint] = useState(false);
  const [misses, setMisses] = useState(0);
  const [reviewDone, setReviewDone] = useState<string[]>([]);
  const [briefOpen, setBriefOpen] = useState(true);
  const inRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLines([
      { kind: "sys", text: "CYPHRA secure shell v2.6 — simulated environment. Nothing here touches your real computer." },
      { kind: "sys", text: terminal.learn || !task ? "LEARN MODE: experiment freely. No XP, no mission progress. Try: ls, cd logs; ls, cat notes.txt" : review ? `REVIEW MODE: ${task.title}. No hints, no XP — redo it from memory.` : `Mission loaded: ${task.title}. Type 'help' for commands.` },
    ]);
    setInput(terminal.prefill ?? ""); setMisses(0); setReviewDone([]);
    setBriefOpen(!window.matchMedia("(max-width: 767px)").matches);
    const t = setTimeout(() => inRef.current?.focus(), 50);
    return () => { clearTimeout(t); };
  }, [key, terminal.prefill, terminal.learn, task, review]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [lines]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); closeTerminal(); } };
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("keydown", k); };
  }, [closeTerminal]);

  const done = review ? reviewDone : progress?.doneObjectives ?? [];
  const stuck = task?.objectives.find((o) => !o.optional && !done.includes(o.id));
  const hintLevel = task ? progress?.hints[task.id] ?? 0 : 0;
  const finished = task && !review ? progress?.done[task.id] : undefined;
  const reviewComplete = review && task ? task.objectives.filter((o) => !o.optional).every((o) => reviewDone.includes(o.id)) : false;

  function submit() {
    const line = input; setInput(""); setHIdx(null);
    const p = prompt(sh);
    const res = execute(sh, line);
    const newLines: Line[] = res.clear ? [] : [...lines, { kind: "in", text: `${p} ${line}` }];
    const anyErr = res.records.some((r) => !r.ok);
    if (res.output) newLines.push({ kind: anyErr ? "err" : "out", text: res.output });
    if (anyErr) sfx("bad");
    if (!terminal.learn && task && progress && res.records.length) {
      const pending = task.objectives.filter((o) => !done.includes(o.id));
      const hit = pending.filter((o) => res.records.some((r) => { try { return o.check(r, sh); } catch { return false; } })).map((o) => o.id);
      const askedHelp = res.records.some((r) => r.cmd === "help");
      if (review) {
        if (hit.length) { const next = [...reviewDone, ...hit]; setReviewDone(next); sfx("xp"); hit.forEach((id) => newLines.push({ kind: "ok", text: `✔ Remembered: ${task.objectives.find((o) => o.id === id)!.text}` }));
          if (task.objectives.filter((o) => !o.optional).every((o) => next.includes(o.id))) { sfx("complete"); newLines.push({ kind: "ok", text: "★ Review complete — you remembered it all!" }); toast(`Review complete: ${task.title}`, "xp"); } }
      } else {
        countCommand();
        if (hit.length) { completeObjectives(task.id, hit); hit.forEach((id) => newLines.push({ kind: "ok", text: `✔ Objective complete: ${task.objectives.find((o) => o.id === id)!.text}` })); }
      }
      // Only nudge when asked for help or clearly stuck, so normal exploration doesn't look like an error.
      const m = hit.length ? 0 : misses + 1; setMisses(m);
      if (!hit.length && pending.length && (askedHelp || m >= STUCK_AFTER)) {
        newLines.push({ kind: "sys", text: `Next up: ${pending[0].text}${review ? "" : " — stuck? Try Get Hint."}` });
        setMisses(0);
      }
      const sub = res.records.find((r) => r.cmd === "submit" && r.ok);
      if (sub && !hit.length) newLines.push({ kind: "err", text: "✖ Flag rejected. Keep investigating." });
    }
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
    if (!task || hintLevel >= 3) return;
    if (HINT_COST[hintLevel] > 0 && !confirmHint) { setConfirmHint(true); return; }
    setConfirmHint(false); takeHint(task.id);
  }

  // "What you learned": commands actually used in this sandbox, one line each.
  const used = [...new Set(sh.history.flatMap((h) => h.split(/;|&&|\|/).map((c) => c.trim().split(/\s+/)[0]).map((c) => (c === "sudo" ? "sudo" : c))))].filter((c) => COMMANDS.includes(c));
  const explain = (c: string) => LIBRARY.find((l) => l.cmd === c)?.explain ?? (c === "sudo" ? "Runs one command with admin rights (needed for protected logs)." : c === "submit" ? "Submits a flag for verification." : "Simulated Linux command.");
  const scenario = task ? SCENARIOS[task.id] : undefined;
  const picked = task ? progress?.quiz?.[task.id] : undefined;
  const answer = (i: number) => { if (!task || !progress || picked !== undefined) return; save({ ...progress, quiz: { ...(progress.quiz ?? {}), [task.id]: i } }); sfx(i === scenario!.answer ? "ok" : "bad"); };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/80 p-1 backdrop-blur-sm md:p-6">
      <div className="glass flex h-full w-full max-w-7xl flex-col overflow-hidden rounded-xl md:flex-row">
        {task && !terminal.learn && (
          <aside className={"flex w-full flex-col gap-4 overflow-y-auto border-b p-3 text-sm md:max-h-none md:w-[380px] md:border-r md:border-b-0 md:p-5 " + (briefOpen ? "max-h-[48%]" : "max-h-14")}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono text-xs text-primary">{task.kind === "mission" ? `MISSION ${String(task.index).padStart(2, "0")}` : `CHALLENGE ${task.index}`} · {task.room}{review && <span className="text-accent"> · REVIEW</span>}</div>
                <h2 className="mt-1 truncate font-display text-xl font-bold md:text-2xl">{task.title}</h2>
              </div>
              <button onClick={() => setBriefOpen(!briefOpen)} className="rounded border p-1.5 md:hidden" aria-label={briefOpen ? "Hide briefing" : "Show briefing"}>{briefOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</button>
            </div>
            <p className="-mt-2 text-sm text-muted-foreground">{task.story}</p>
            <div className="rounded-md border bg-muted/40 p-3 text-sm"><span className="font-mono text-xs text-green">INSTRUCTIONS</span><p className="mt-1">{review ? "Complete every objective again from memory. Hints are off." : task.instructions}</p></div>
            <div>
              <div className="mb-2 font-mono text-xs text-muted-foreground">OBJECTIVES</div>
              <ul className="space-y-2">
                {task.objectives.map((o) => (
                  <li key={o.id} className="flex items-start gap-2 text-sm">
                    {done.includes(o.id) ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
                    <span className={done.includes(o.id) ? "text-muted-foreground line-through" : ""}>{o.text}</span>
                    {!review && <span className="ml-auto font-mono text-xs text-primary">+{o.optional ? XP.optional : tierXP(o.tier)}</span>}
                  </li>
                ))}
              </ul>
            </div>
            {!review && (
              <div className="rounded-md border p-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-mono text-xs text-accent"><Lightbulb className="h-4 w-4" /> HINTS {hintLevel}/3</span>
                  {hintLevel < 3 && (
                    <button onClick={getHint} className="rounded border border-accent/50 px-2 py-1 text-xs text-accent hover:bg-accent/10">
                      {HINT_LABEL[hintLevel]} {HINT_COST[hintLevel] ? `(-${HINT_COST[hintLevel]} XP)` : "(free)"}
                    </button>
                  )}
                </div>
                {confirmHint && (
                  <div className="mt-2 rounded bg-destructive/10 p-2 text-xs">
                    This hint costs {HINT_COST[hintLevel]} XP and removes the +{XP.noHint} no-hint bonus.
                    <div className="mt-2 flex gap-2"><button onClick={getHint} className="rounded bg-destructive px-2 py-1 text-destructive-foreground">Confirm</button><button onClick={() => setConfirmHint(false)} className="rounded border px-2 py-1">Cancel</button></div>
                  </div>
                )}
                {stuck && hintLevel > 0 && <p className="mt-2 text-xs text-muted-foreground">Stuck on: <b className="text-foreground">{stuck.text}</b></p>}
                {(stuck ? objectiveHints(stuck) : task.hints).slice(0, hintLevel).map((h, i) => <p key={i} className="mt-2 border-l-2 border-accent pl-2 font-mono text-xs"><b>{HINT_LABEL[i]}:</b> {h}</p>)}
                {hintLevel === 0 && <p className="mt-2 text-xs text-muted-foreground">Hints always explain the step you are on right now: 1 nudges, 2 names the command, 3 gives the exact line. Finish without hints for +{XP.noHint} XP.</p>}
              </div>
            )}
            {scenario && (
              <div className="rounded-md border border-primary/40 p-3">
                <div className="mb-1 flex items-center gap-2 font-mono text-xs text-primary"><HelpCircle className="h-4 w-4" /> SCENARIO CHECK</div>
                <p className="text-sm">{scenario.q}</p>
                <div className="mt-2 space-y-1.5">
                  {scenario.options.map((opt, i) => {
                    const state = picked === undefined ? "" : i === scenario.answer ? "border-green bg-green/10 text-green" : i === picked ? "border-destructive bg-destructive/10 text-destructive" : "opacity-50";
                    return <button key={i} disabled={picked !== undefined} onClick={() => answer(i)} className={"w-full rounded border px-2 py-1.5 text-left text-xs " + (state || "hover:border-primary")}>{String.fromCharCode(65 + i)}. {opt}</button>;
                  })}
                </div>
                {picked !== undefined && <p className={"mt-2 text-xs " + (picked === scenario.answer ? "text-green" : "text-muted-foreground")}>{picked === scenario.answer ? "Correct. " : "Not quite. "}{scenario.why}</p>}
              </div>
            )}
            {(finished || reviewComplete) && (
              <div className="glow-green animate-celebrate rounded-md border border-green/50 bg-green/10 p-3 text-sm">
                <div className="flex items-center gap-2 font-bold text-green"><Trophy className="h-4 w-4" /> {review ? "Review complete" : `${task.kind === "mission" ? "Mission" : "Challenge"} complete`}</div>
                {finished && <p className="mt-1 text-muted-foreground">Score {finished.score} XP · {finished.hints} hints used.</p>}
                <div className="mt-3 font-mono text-xs text-green">WHAT YOU LEARNED</div>
                <ul className="mt-1 space-y-1 text-xs">
                  {(used.length ? used : task.outcomes).map((c) => <li key={c}>{used.length ? <><b className="font-mono text-primary">{c}</b> — {explain(c)}</> : <>• {c}</>}</li>)}
                </ul>
                <p className="mt-2 text-[11px] text-muted-foreground">Everything you ran was simulated — nothing touched your real computer. Press ESC to return to the lab.</p>
                {!review && <button onClick={() => useGame.getState().openTerminal(task.id, { review: true })} className="mt-2 flex items-center gap-1 rounded border border-accent/50 px-2 py-1 text-xs text-accent"><RotateCcw className="h-3 w-3" /> Review without hints</button>}
              </div>
            )}
          </aside>
        )}
        <section className="flex min-h-0 flex-1 flex-col bg-background/90 scanlines" onClick={() => inRef.current?.focus()}>
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="truncate font-mono text-xs text-primary">cyphra@linux — {terminal.learn || !task ? "learn-mode" : review ? `review-${task.id}` : task.id}</span>
            <button onClick={closeTerminal} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /> ESC</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3 font-mono text-[13px] leading-relaxed md:p-4">
            {lines.map((l, i) => (
              <pre key={i} className={"whitespace-pre-wrap break-words " + { in: "text-foreground", out: "text-muted-foreground", err: "text-destructive", sys: "text-accent", ok: "text-green" }[l.kind]}>{l.text}</pre>
            ))}
            <div className="flex items-center gap-2" ref={endRef}>
              <span className="shrink-0 text-green">{prompt(sh)}</span>
              <input ref={inRef} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKey} enterKeyHint="send" spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off" aria-label="Terminal input" className="min-w-0 flex-1 bg-transparent text-base text-foreground caret-primary outline-none md:text-[13px]" />
            </div>
          </div>
          <div className="flex items-center gap-2 border-t px-3 py-1.5 font-mono text-[10px] text-muted-foreground"><Lock className="h-3 w-3 shrink-0" /> <span className="truncate">Simulated sandbox · Tab autocomplete · ↑↓ history · | pipes · &gt; &gt;&gt; redirect · ; and && chain · sudo for admin files</span></div>
        </section>
      </div>
    </div>
  );
}
