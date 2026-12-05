import { useEffect, useRef, useState } from "react";
import { ArrowRight, Play, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { playIntroSound } from "@/game/audio";
import { LogoMark } from "./Logo";

export function IntroScreen({ onDone }: { onDone: () => void }) {
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [phase, setPhase] = useState(0);
  const stopAudio = useRef<(() => void) | null>(null);

  useEffect(() => () => { stopAudio.current?.(); }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(onDone, 8800);
    const stages = [window.setTimeout(() => setPhase(1), 1800), window.setTimeout(() => setPhase(2), 4200), window.setTimeout(() => setPhase(3), 6500)];
    return () => { window.clearTimeout(timer); stages.forEach(window.clearTimeout); };
  }, [playing, onDone]);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") onDone(); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [onDone]);

  function start() {
    if (playing) return;
    if (!muted) stopAudio.current = playIntroSound();
    setPlaying(true);
  }

  return (
    <section aria-label="CYPHRA opening" className={`cyphra-intro fixed inset-0 z-[100] flex flex-col overflow-hidden bg-background ${playing ? "intro-playing" : ""}`}>
      <div className="cyber-grid intro-grid pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="intro-frame pointer-events-none absolute inset-5 border border-primary/20 md:inset-10" aria-hidden="true" />
      <div className="intro-sweep pointer-events-none absolute inset-x-0 top-0 h-px bg-primary" aria-hidden="true" />
      <div className="intro-data pointer-events-none absolute inset-y-28 left-14 hidden w-40 overflow-hidden font-mono text-[10px] leading-6 text-primary/30 min-[1200px]:block" aria-hidden="true">
        0xC7F1 :: INITIALIZE<br />01011001 11000110<br />ENCRYPTED CHANNEL<br />0xA9D4 :: HANDSHAKE<br />11001010 00110101<br />TRACE / DECODE / EXECUTE<br />0xF801 :: ACCESS GRANTED
      </div>
      <header className="relative flex items-center justify-between px-8 pt-8 md:px-14 md:pt-14">
        <span className="font-mono text-[10px] text-muted-foreground">CYPHRA / ACADEMY</span>
        <Button variant="ghost" size="icon" aria-label={muted ? "Enable intro sound" : "Mute intro sound"} title={muted ? "Enable intro sound" : "Mute intro sound"}
          onClick={() => { if (!muted) stopAudio.current?.(); setMuted(!muted); }}>
          {muted ? <VolumeX /> : <Volume2 />}
        </Button>
      </header>
      <div className="relative flex flex-1 flex-col items-center justify-center px-6 pb-8 text-center">
        <div className="intro-mark mb-6 text-primary"><LogoMark size={56} /></div>
        <div className="mb-4 flex items-center gap-3 font-mono text-[10px] text-green md:text-xs">
          <span className="h-px w-8 bg-green/50" /> {playing ? ["ESTABLISHING UPLINK", "DECRYPTING THE SIGNAL", "ACCESS GRANTED", "WELCOME, OPERATOR"][phase] : "CYBER OPERATIONS"} <span className="h-px w-8 bg-green/50" />
        </div>
        <h1 className="intro-title font-display font-bold text-foreground" aria-label="CYPHRA">CYPHRA</h1>
        <p className="intro-tagline mt-5 font-mono text-xs text-primary md:text-sm">DECODE. EXECUTE. DOMINATE.</p>
        <div className="mt-10 flex h-12 items-center justify-center">
          {!playing ? <Button onClick={start} size="lg" className="gap-3 rounded-none border border-primary/60 bg-primary/10 font-display text-primary hover:bg-primary/20"><Play /> Enter CYPHRA <ArrowRight /></Button>
            : <div className="intro-progress h-px w-48 overflow-hidden bg-muted" aria-label="Opening in progress"><span className="block h-full bg-primary" /></div>}
        </div>
      </div>
      <footer className="relative flex items-center justify-between px-8 pb-8 md:px-14 md:pb-14">
        <div className="flex items-center gap-4">
          <span className="font-mono text-[10px] text-muted-foreground">DECODE THE UNKNOWN.</span>
          <span aria-label="Founder signature: S" className="border-l border-primary/30 pl-4 font-serif text-4xl italic leading-none text-primary">S</span>
        </div>
        <Button variant="ghost" size="sm" onClick={onDone} className="text-muted-foreground">Skip intro <ArrowRight /></Button>
      </footer>
    </section>
  );
}