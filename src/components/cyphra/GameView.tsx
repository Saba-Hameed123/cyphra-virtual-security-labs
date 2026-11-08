import { useEffect, useState } from "react";
import { Lab3D, ROOMS, input, playRoomSound } from "./Lab3D";
import { useGame } from "@/game/store";
import { CHALLENGES, MISSIONS, taskById } from "@/game/missions";
import { rankFor } from "@/game/progress";
import { resetShell } from "./TerminalPanel";
import { Monitor, Pause } from "lucide-react";

export function GameView() {
  const { progress, terminal, go, openTerminal, toast } = useGame();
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

  const next = MISSIONS.find((m) => !progress?.done[m.id]) ?? CHALLENGES.find((c) => !progress?.done[c.id]);
  const nextRoom = next ? ROOMS.findIndex((r) => r.tasks.includes(next.id)) : -1;
  const rk = rankFor(progress?.xp ?? 0);
  const nearTask = near ? taskById(near) : null;
  const blocked = paused || terminal.open;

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
          <span>Access terminal: <b>{nearTask.title}</b>{progress?.done[nearTask.id] && <span className="text-green"> ✔</span>}</span>
        </button>
      )}
      {!blocked && !touch && (
        <div className="pointer-events-none absolute bottom-3 left-3 font-mono text-[11px] text-muted-foreground">Click to look · WASD move · Shift sprint · E interact · ESC pause</div>
      )}
      {touch && !blocked && <TouchControls />}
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
