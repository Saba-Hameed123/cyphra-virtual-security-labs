import introTrack from "@/assets/cyphra-opening.asset.json";

// Subtle synthesized UI sounds via WebAudio. Respects the sound setting.
let ctx: AudioContext | null = null;
const TONES: Record<string, [number, number, number][]> = {
  open: [[660, 0, 0.06], [990, 0.06, 0.08]],
  ok: [[880, 0, 0.05]],
  bad: [[220, 0, 0.12]],
  xp: [[784, 0, 0.06], [1046, 0.07, 0.1]],
  ach: [[1046, 0, 0.08], [1318, 0.09, 0.15]],
  rank: [[392, 0, 0.1], [523, 0.1, 0.1], [659, 0.2, 0.1], [784, 0.3, 0.12], [1046, 0.42, 0.35]],
  complete: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1046, 0.3, 0.14], [1318, 0.45, 0.3]],
  room: [[330, 0, 0.15]],
};
export function sfx(name: keyof typeof TONES | string) {
  if (typeof window === "undefined") return;
  try {
    const s = JSON.parse(localStorage.getItem("cyphra.settings.v1") || "{}");
    if (s.sound === false) return;
    ctx ??= new AudioContext();
    const now = ctx.currentTime;
    for (const [f, t, d] of TONES[name] ?? []) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, now + t); g.gain.exponentialRampToValueAtTime(0.06, now + t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + t + d);
      o.connect(g).connect(ctx.destination); o.start(now + t); o.stop(now + t + d + 0.02);
    }
  } catch { /* audio unavailable */ }
}

// A gesture-started, layered ident; isolated from gameplay sounds and settings.
export function playIntroSound(): () => void {
  let audio: AudioContext | null = null;
  let track: HTMLAudioElement | null = null;
  try {
    const settings = JSON.parse(localStorage.getItem("cyphra.settings.v1") || "{}");
    if (settings.sound === false) return () => {};
    track = new Audio(introTrack.url);
    track.volume = 1;
    void track.play().catch(() => {});
    audio = new AudioContext();
    void audio.resume().catch(() => {});
    const now = audio.currentTime;
    const master = audio.createGain();
    master.gain.value = 0.65;
    const compressor = audio.createDynamicsCompressor();
    master.connect(compressor).connect(audio.destination);

    // Rising electronic charge, deep impact, then a bright resolving chord.
    const sweep = audio.createOscillator();
    const sweepGain = audio.createGain();
    sweep.type = "sawtooth";
    sweep.frequency.setValueAtTime(48, now);
    sweep.frequency.exponentialRampToValueAtTime(520, now + 1.1);
    sweepGain.gain.setValueAtTime(0.001, now);
    sweepGain.gain.exponentialRampToValueAtTime(0.18, now + 0.9);
    sweepGain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    const filter = audio.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 1100;
    sweep.connect(sweepGain).connect(filter).connect(master);
    sweep.start(now); sweep.stop(now + 1.3);

    // Crisp data bursts and access tones layered over the cinematic track.
    for (let i = 0; i < 20; i++) {
      const tick = audio.createOscillator(); const gain = audio.createGain();
      const time = now + i * 0.11;
      tick.type = "square"; tick.frequency.value = [1200, 1800, 900, 2400][i % 4];
      gain.gain.setValueAtTime(0.035, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.035);
      tick.connect(gain).connect(master); tick.start(time); tick.stop(time + 0.04);
    }

    for (const [frequency, start, duration, volume] of [
      [90, 1.05, 1.5, 0.7], [130.81, 1.1, 2.4, 0.22],
      [196, 1.15, 2.3, 0.16], [261.63, 1.2, 2.2, 0.14],
      [392, 1.4, 1.8, 0.1], [523.25, 1.6, 1.6, 0.08],
    ]) {
      const tone = audio.createOscillator(); const gain = audio.createGain();
      tone.type = "sine";
      tone.frequency.setValueAtTime(frequency, now + start);
      if (frequency === 90) tone.frequency.exponentialRampToValueAtTime(32, now + start + duration);
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(volume, now + start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);
      tone.connect(gain).connect(master);
      tone.start(now + start); tone.stop(now + start + duration + 0.03);
    }
  } catch { /* Keep the opening usable when audio is unavailable. */ }
  return () => {
    if (track) { track.pause(); track.currentTime = 0; }
    if (audio && audio.state !== "closed") void audio.close().catch(() => {});
  };
}
