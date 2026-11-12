import { useEffect, useState } from "react";
import { Lab3D, ROOMS, input, playRoomSound } from "./Lab3D";
import { useGame } from "@/game/store";
import { taskById } from "@/game/missions";
import { nextTask, lockReason } from "@/game/rooms";
import { rankFor } from "@/game/progress";
import { resetShell } from "./TerminalPanel";
import { Monitor, Pause } from "lucide-react";

export function GameView() {
  const { progress, terminal, go, openTerminal, toast, save } = useGame();
  const [tutStep, setTutStep] = useState(0);
  const [near, setNear] = useState<string | null>(null);
  const [room, setRoom] = useState(0);
  const [paused, setPaused] = useState(false);
  const [touch, setTouch] = useState(false);
  useEffect(() => { setTouch(window.matchMedia("(pointer: coarse)").matches); }, []);

  useEffect(() => {
    const onLock = () => { if (!document.pointerLockElement && !useGame.getState().terminal.open) setPaused(true); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !useGame.getState().terminal.open) setPaused((p) => !p); };
    document.addEventListener("pointerlockchange", onLock); window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerlockchange", onLock); window.removeEventListener("keydown", onKey); document.exitPointerLock?.(); };
  }, []);

  const next = nextTask(progress);
  const nextRoom = next ? ROOMS.findIndex((r) => r.tasks.includes(next.id)) : -1;
  const rk = rankFor(progress?.xp ?? 0);
  const nearTask = near ? taskById(near) : null;
  const showTutorial = !!progress && !progress.tutorialDone;
  const blocked = paused || terminal.open || showTutorial;
  const nearLock = nearTask ? lockReason(progress, nearTask) : null;

  return (
    <div className="fixed inset-0 bg-background">
      <Lab3D paused={blocked} onNear={setNear} onRoom={(i) => { setRoom(i); if (i >= 0) { playRoomSound(); toast(`Entered ${ROOMS[i].name}`); } }} />
      {/* HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-3 md:p-4">
        <div className="glass pointer-events-auto rounded-lg p-3 text-sm">
          <div className="font-mono text-[10px] text-primary">{ROOMS[room]?.name.toUpperCase()}</div>
          <div className="font-display font-bold">{progress?.name} · {rk.name}</div>
          <div className="mt-1 h-1.5 w-44 overflow-hidden rounded bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${rk.pct * 100}%` }} /></div>
          <div className="mt-1 font-mono text-[10px] text-muted-foreground">{progress?.xp} XP {rk.next && `· ${rk.toNext} to ${rk.next.name}`}</div>
        </div>
        <div className="flex gap-2">
          <div className="glass hidden max-w-xs rounded-lg p-3 text-sm md:block">
            <div className="font-mono text-[10px] text-green">CURRENT OBJECTIVE</div>
            {next ? <div>Go to <b>{ROOMS[nextRoom]?.name}</b> and open <b>{next.title}</b> <span className="text-muted-foreground">(green beacon)</span></div> : <div>All operations complete. Claim your certificate!</div>}
          </div>
          <button onClick={() => { document.exitPointerLock?.(); setPaused(true); }} className="glass pointer-events-auto rounded-lg p-3" aria-label="Pause"><Pause className="h-5 w-5" /></button>
        </div>
      </div>
      {!blocked && <div className="pointer-events-none absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary glow" />}
      {nearTask && !blocked && (
        <button onClick={() => openTerminal(nearTask.id)} className="glass glow absolute bottom-24 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-lg px-5 py-3 md:bottom-16">
          <span className="rounded border border-primary px-2 font-mono text-primary">E</span>
          <Monitor className="h-4 w-4 text-primary" />
          <span>{nearLock ? <>🔒 <b>{nearTask.title}</b> <span className="text-muted-foreground">— {nearLock}</span></> : <>Access terminal: <b>{nearTask.title}</b>{progress?.done[nearTask.id] && <span className="text-green"> ✔</span>}</>}</span>
        </button>
      )}
      {!blocked && !touch && (
        <div className="pointer-events-none absolute bottom-3 left-3 font-mono text-[11px] text-muted-foreground">Click to look · WASD move · Shift sprint · E interact · ESC pause</div>
      )}
      {touch && !blocked && <TouchControls />}
      {showTutorial && <Tutorial step={tutStep} touch={touch} onNext={() => setTutStep(tutStep + 1)} onDone={() => { if (progress) save({ ...progress, tutorialDone: true }); }} />}
      {paused && !terminal.open && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/70 backdrop-blur">
          <div className="glass w-80 space-y-2 rounded-xl p-6">
            <h2 className="mb-3 font-display text-2xl font-bold tracking-widest">PAUSED</h2>
            <MenuBtn onClick={() => setPaused(false)}>Resume</MenuBtn>
            <MenuBtn onClick={() => { const id = progress?.lastTask; if (id) { resetShell(id); toast(`Mission sandbox reset: ${taskById(id)?.title}. Earned XP is kept.`); } else toast("No mission started yet."); setPaused(false); }}>Restart Mission</MenuBtn>
            <MenuBtn onClick={() => go("settings")}>Settings</MenuBtn>
            <MenuBtn onClick={() => go("menu")}>Return to Main Menu</MenuBtn>
            <p className="pt-2 text-xs text-muted-foreground">Desktop with mouse & keyboard is recommended.</p>
          </div>
        </div>
      )}
    </div>
  );
}

const TUTORIAL = (touch: boolean) => [
  { t: "INCIDENT BRIEFING", b: "You're a new analyst at CYPHRA Academy. At 02:16 last night an intruder logged in as root from an outside address. Every mission you clear uncovers the next clue — from finding your feet in Linux to tracing and blocking the attacker." },
  { t: "MOVE AROUND", b: touch ? "Use the arrow pad (bottom left) to walk. Drag on the right half of the screen to look around." : "Click the screen to look with the mouse. Walk with W A S D or the arrow keys; hold Shift to run. Press ESC any time to pause." },
  { t: "USE A COMPUTER", b: touch ? "Walk up to a glowing computer — the green beacon marks your next mission — then tap the E button." : "Walk up to a glowing computer — the green beacon marks your next mission — and press E. Each screen shows its mission number and whether it's ready, locked or done." },
  { t: "THE TERMINAL", b: "Type Linux commands and press Enter. The briefing on the left lists your objectives; they tick off as you complete them. Tab autocompletes, ↑ repeats a command, and ; runs several commands on one line." },
  { t: "HINTS", b: "Stuck? Hint 1 is a free nudge, hint 2 explains the pattern (-5 XP), hint 3 gives the answer (-15 XP). Finish with no hints for a +25 XP bonus. Everything is simulated — nothing touches your real computer." },
];
function Tutorial({ step, touch, onNext, onDone }: { step: number; touch: boolean; onNext: () => void; onDone: () => void }) {
  const steps = TUTORIAL(touch); const s = steps[Math.min(step, steps.length - 1)]; const last = step >= steps.length - 1;
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/70 p-4 backdrop-blur-sm">
      <div className="glass animate-celebrate w-full max-w-md space-y-3 rounded-xl p-6">
        <div className="font-mono text-xs text-primary">TUTORIAL {step + 1}/{steps.length}</div>
        <h2 className="font-display text-2xl font-bold tracking-wider">{s.t}</h2>
        <p className="text-sm text-muted-foreground">{s.b}</p>
        <div className="flex gap-1">{steps.map((_, i) => <span key={i} className={"h-1 flex-1 rounded " + (i <= step ? "bg-primary" : "bg-muted")} />)}</div>
        <div className="flex justify-between pt-1">
          <button onClick={onDone} className="text-xs text-muted-foreground hover:text-foreground">Skip tutorial</button>
          <button onClick={last ? onDone : onNext} className="rounded bg-primary px-4 py-2 font-bold text-primary-foreground">{last ? "Start Mission 1" : "Next"}</button>
        </div>
      </div>
    </div>
  );
}

function MenuBtn({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return <button onClick={onClick} className="w-full rounded-md border px-4 py-2 text-left hover:border-primary hover:bg-primary/10">{children}</button>;
}

function TouchControls() {
  const hold = (x: number, y: number) => ({
    onPointerDown: () => { input.touchMove = [x, y]; }, onPointerUp: () => { input.touchMove = [0, 0]; }, onPointerLeave: () => { input.touchMove = [0, 0]; },
  });
  const [last, setLast] = useState<[number, number] | null>(null);
  return (
    <>
      <div className="absolute right-0 top-28 bottom-0 w-1/2 touch-none" onPointerDown={(e) => setLast([e.clientX, e.clientY])} onPointerUp={() => setLast(null)}
        onPointerMove={(e) => { if (!last) return; input.lookDX += (e.clientX - last[0]) * 1.5; input.lookDY += (e.clientY - last[1]) * 1.5; setLast([e.clientX, e.clientY]); }} />
      <div className="absolute bottom-6 left-6 grid grid-cols-3 gap-1 select-none">
        <span /><button className="glass h-12 w-12 rounded" {...hold(0, 1)}>▲</button><span />
        <button className="glass h-12 w-12 rounded" {...hold(-1, 0)}>◄</button><button className="glass h-12 w-12 rounded" {...hold(0, -1)}>▼</button><button className="glass h-12 w-12 rounded" {...hold(1, 0)}>►</button>
      </div>
      <button className="glass glow absolute bottom-8 right-8 h-16 w-16 rounded-full font-mono text-xl text-primary" onClick={() => (input.interact = true)}>E</button>
    </>
  );
}
