import introTrack from "@/assets/cyphra-network-opening.asset.json";

// Subtle synthesized UI sounds via WebAudio. Respects the sound setting.
let ctx: AudioContext | null = null;
let gameTrack: HTMLAudioElement | null = null;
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

/** Quiet ambient loop for active gameplay; the opening soundtrack remains separate. */
export function playGameMusic(): () => void {
  if (typeof window === "undefined") return () => {};
  try {
    const settings = JSON.parse(localStorage.getItem("cyphra.settings.v1") || "{}");
    if (settings.sound === false) return () => {};
    gameTrack ??= new Audio("/cyphra-calm-game.mp3");
    gameTrack.loop = true;
    gameTrack.volume = 0.14;
    gameTrack.preload = "auto";
    void gameTrack.play().catch(() => {});
  } catch { /* Gameplay remains available when audio is unavailable. */ }
  return () => {
    if (gameTrack) {
      gameTrack.pause();
      gameTrack.currentTime = 0;
      gameTrack = null;
    }
  };
}

// Gesture-started, loudness-mastered electronic ident, separate from game SFX.
export function playIntroSound(): () => void {
  let audio: AudioContext | null = null;
  let track: HTMLAudioElement | null = null;
  try {
    const settings = JSON.parse(localStorage.getItem("cyphra.settings.v1") || "{}");
    if (settings.sound === false) return () => {};
    track = new Audio(introTrack.url);
    track.volume = 1;
    audio = new AudioContext();
    void audio.resume().catch(() => {});
    const source = audio.createMediaElementSource(track);
    const compressor = audio.createDynamicsCompressor();
    compressor.threshold.value = -3;
    compressor.knee.value = 3;
    compressor.ratio.value = 8;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.12;
    source.connect(compressor).connect(audio.destination);
    void track.play().catch(() => {});
  } catch { /* Keep the opening usable when audio is unavailable. */ }
  return () => {
    if (track) { track.pause(); track.currentTime = 0; }
    if (audio && audio.state !== "closed") void audio.close().catch(() => {});
  };
}
