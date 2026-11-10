import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, Text } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useGame } from "@/game/store";
import { taskById } from "@/game/missions";
import { ROOMS, isUnlocked, nextTask, roomOpen } from "@/game/rooms";
import { sfx } from "@/game/audio";

export { ROOMS };
// ---- Layout (plain data) ----
const RW = 14, RD = 14;
type Box = { min: [number, number]; max: [number, number] };
type Station = { id: string; x: number; z: number; room: number };

function buildLayout() {
  const walls: Box[] = []; const stations: Station[] = [];
  const W = ROOMS.length * RW; const x0 = -RW / 2;
  walls.push({ min: [x0, -RD / 2 - 0.3], max: [x0 + W, -RD / 2] }, { min: [x0, RD / 2], max: [x0 + W, RD / 2 + 0.3] });
  walls.push({ min: [x0 - 0.3, -RD / 2], max: [x0, RD / 2] }, { min: [x0 + W, -RD / 2], max: [x0 + W + 0.3, RD / 2] });
  for (let i = 1; i < ROOMS.length; i++) {
    const x = x0 + i * RW;
    walls.push({ min: [x - 0.15, -RD / 2], max: [x + 0.15, -1.6] }, { min: [x - 0.15, 1.6], max: [x + 0.15, RD / 2] });
  }
  ROOMS.forEach((r, i) => {
    const cx = i * RW; const n = r.tasks.length;
    r.tasks.forEach((id, j) => {
      const x = cx + (j - (n - 1) / 2) * (n > 3 ? 3 : 4); const z = -RD / 2 + 1.6;
      stations.push({ id, x, z, room: i });
      walls.push({ min: [x - 1.1, z - 0.6], max: [x + 1.1, z + 0.5] });
    });
    walls.push({ min: [cx + 4.5 - 0.7, -0.7], max: [cx + 4.5 + 0.7, 0.7] });
    // server racks along front wall
    for (let k = -1; k <= 1; k += 2) walls.push({ min: [cx + k * 4.5 - 0.5, RD / 2 - 1.3], max: [cx + k * 4.5 + 0.5, RD / 2 - 0.3] });
  });
  return { walls, stations };
}
export const LAYOUT = buildLayout();

/** Doorways into locked rooms are solid. Updated from progress each render. */
export const lockedRooms = new Set<number>();
const doorBox = (i: number): Box => { const x = -RW / 2 + i * RW; return { min: [x - 0.2, -1.6], max: [x + 0.2, 1.6] }; };

export function collide(x: number, z: number, r = 0.35): [number, number] {
  for (const b of [...LAYOUT.walls, ...[...lockedRooms].map(doorBox)]) {
    const cx = Math.max(b.min[0], Math.min(x, b.max[0])); const cz = Math.max(b.min[1], Math.min(z, b.max[1]));
    const dx = x - cx, dz = z - cz; const d2 = dx * dx + dz * dz;
    if (d2 < r * r) { const d = Math.sqrt(d2) || 0.0001; x = cx + (dx / d) * r; z = cz + (dz / d) * r; }
  }
  return [x, z];
}

// ---- Input shared with mobile overlay ----
export const input = { keys: new Set<string>(), touchMove: [0, 0], lookDX: 0, lookDY: 0, interact: false };

function makeFloorTex() {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d")!;
  g.fillStyle = "#0b1220"; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "#16324a"; g.lineWidth = 2; g.strokeRect(1, 1, 254, 254);
  g.strokeStyle = "#0e2236"; g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
  g.fillStyle = "#00e5ff22"; g.fillRect(124, 124, 8, 8);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(ROOMS.length * 7, 7); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeScreenTex(label: string, title: string, state: "done" | "ready" | "locked", color: string) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 320; const g = c.getContext("2d");
  if (!g) return new THREE.CanvasTexture(c);
  g.fillStyle = "#050a12"; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = state === "done" ? "#00ff9c" : state === "locked" ? "#475569" : color; g.lineWidth = 8; g.strokeRect(4, 4, c.width - 8, c.height - 8);
  g.textAlign = "center";
  g.fillStyle = state === "locked" ? "#64748b" : color; g.font = "bold 64px monospace"; g.fillText(label.toUpperCase(), 256, 100);
  g.fillStyle = "#cbd5e1"; g.font = "26px monospace"; g.fillText(title.length > 28 ? title.slice(0, 27) + "…" : title, 256, 156);
  g.fillStyle = state === "done" ? "#00ff9c" : state === "locked" ? "#f87171" : "#e5e7eb"; g.font = "bold 46px monospace";
  g.fillText(state === "done" ? "✓ DONE" : state === "locked" ? "🔒 LOCKED" : "▶ READY", 256, 260);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function Workstation({ s, done, active, locked }: { s: Station; done: boolean; active: boolean; locked: boolean }) {
  const task = taskById(s.id); const col = ROOMS[s.room].color;
  const label = task ? `${task.kind === "mission" ? "Mission" : "Challenge"} ${task.index}` : s.id;
  const state = done ? "done" : locked ? "locked" : "ready";
  const tex = useMemo(() => makeScreenTex(label, task?.title ?? "", state, col), [label, task, state, col]);
  useEffect(() => () => tex.dispose(), [tex]);
  const beacon = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { if (beacon.current) { beacon.current.position.y = 2.9 + Math.sin(clock.elapsedTime * 2) * 0.12; beacon.current.rotation.y += 0.02; } });
  return (
    <group position={[s.x, 0, s.z]}>
      <mesh position={[0, 0.75, 0]} castShadow><boxGeometry args={[2.2, 0.08, 1]} /><meshStandardMaterial color="#1b2536" metalness={0.6} roughness={0.35} /></mesh>
      {[-1, 1].map((k) => <mesh key={k} position={[k * 1, 0.37, 0]}><boxGeometry args={[0.08, 0.74, 0.9]} /><meshStandardMaterial color="#111827" metalness={0.8} roughness={0.3} /></mesh>)}
      <mesh position={[0, 1.35, -0.3]}><boxGeometry args={[1.5, 0.95, 0.06]} /><meshStandardMaterial color="#0a0f1a" /></mesh>
      <mesh position={[0, 1.35, -0.265]}><planeGeometry args={[1.4, 0.85]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
      <mesh position={[0, 0.85, -0.3]}><boxGeometry args={[0.1, 0.2, 0.1]} /><meshStandardMaterial color="#1f2937" /></mesh>
      <mesh position={[0, 0.8, 0.15]}><boxGeometry args={[0.9, 0.03, 0.3]} /><meshStandardMaterial color="#1f2937" emissive={col} emissiveIntensity={0.15} /></mesh>
      {/* chair */}
      <group position={[0, 0, 1.0]}>
        <mesh position={[0, 0.5, 0]}><boxGeometry args={[0.55, 0.08, 0.55]} /><meshStandardMaterial color="#1e293b" roughness={0.8} /></mesh>
        <mesh position={[0, 0.85, 0.25]}><boxGeometry args={[0.55, 0.6, 0.06]} /><meshStandardMaterial color="#1e293b" roughness={0.8} /></mesh>
        <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.04, 0.04, 0.5]} /><meshStandardMaterial color="#475569" metalness={0.9} /></mesh>
      </group>
      <mesh position={[0, 0.02, 0.2]} rotation-x={-Math.PI / 2}><ringGeometry args={[1.2, 1.3, 48]} /><meshBasicMaterial color={done ? "#00ff9c" : col} transparent opacity={active ? 0.9 : 0.35} toneMapped={false} /></mesh>
      {active && <mesh ref={beacon} position={[0, 2.9, -0.2]}><octahedronGeometry args={[0.22]} /><meshBasicMaterial color="#00ff9c" toneMapped={false} /></mesh>}
    </group>
  );
}

function Rack({ x, z, color }: { x: number; z: number; color: string }) {
  const leds = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => { if (leds.current) leds.current.opacity = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 6 + x); });
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 1.1, 0]}><boxGeometry args={[1, 2.2, 0.9]} /><meshStandardMaterial color="#0d1422" metalness={0.7} roughness={0.4} /></mesh>
      {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[0, 0.3 + i * 0.25, -0.46]}><boxGeometry args={[0.85, 0.04, 0.01]} /><meshBasicMaterial ref={i === 0 ? leds : undefined} color={i % 3 ? color : "#00ff9c"} transparent toneMapped={false} /></mesh>)}
    </group>
  );
}

function Holo({ x, color }: { x: number; color: string }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, d) => { if (g.current) g.current.rotation.y += d * 0.5; });
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[0.6, 0.7, 0.3, 24]} /><meshStandardMaterial color="#111827" metalness={0.8} /></mesh>
      <group ref={g} position={[0, 1.4, 0]}>
        <mesh><icosahedronGeometry args={[0.45, 0]} /><meshBasicMaterial color={color} wireframe toneMapped={false} /></mesh>
        <mesh rotation-x={Math.PI / 2}><torusGeometry args={[0.75, 0.015, 8, 48]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
      </group>
    </group>
  );
}

function World({ quality, locked }: { quality: "low" | "high"; locked: boolean[] }) {
  const floor = useMemo(makeFloorTex, []);
  const W = ROOMS.length * RW;
  return (
    <>
      <color attach="background" args={["#070b14"]} />
      <fog attach="fog" args={["#070b14", 8, 34]} />
      <ambientLight intensity={0.35} />
      <hemisphereLight args={["#7dd3fc", "#0b1220", 0.4]} />
      <Environment resolution={64}>
        <Lightformer intensity={1.5} position={[0, 5, 0]} scale={[10, 10, 1]} rotation-x={Math.PI / 2} />
        <Lightformer intensity={0.8} color="#00e5ff" position={[-5, 1, -1]} rotation-y={Math.PI / 2} scale={[20, 1, 1]} />
      </Environment>
      <mesh rotation-x={-Math.PI / 2} position={[W / 2 - RW / 2, 0, 0]}><planeGeometry args={[W, RD]} /><meshStandardMaterial map={floor} metalness={0.3} roughness={0.6} /></mesh>
      <mesh rotation-x={Math.PI / 2} position={[W / 2 - RW / 2, 3.6, 0]}><planeGeometry args={[W, RD]} /><meshStandardMaterial color="#0a101c" /></mesh>
      {LAYOUT.walls.slice(0, 4 + (ROOMS.length - 1) * 2).map((b, i) => (
        <mesh key={i} position={[(b.min[0] + b.max[0]) / 2, 1.8, (b.min[1] + b.max[1]) / 2]}>
          <boxGeometry args={[b.max[0] - b.min[0], 3.6, b.max[1] - b.min[1]]} /><meshStandardMaterial color="#111a2b" metalness={0.2} roughness={0.7} />
        </mesh>
      ))}
      {ROOMS.map((r, i) => (
        <group key={r.name}>
          <pointLight position={[i * RW, 3.2, 0]} color={r.color} intensity={quality === "high" ? 18 : 10} distance={14} />
          <mesh position={[i * RW, 3.55, 0]}><boxGeometry args={[8, 0.04, 0.12]} /><meshBasicMaterial color={r.color} toneMapped={false} /></mesh>
          <mesh position={[i * RW, 0.03, -RD / 2 + 0.05]}><boxGeometry args={[RW, 0.05, 0.05]} /><meshBasicMaterial color={r.color} toneMapped={false} /></mesh>
          <mesh position={[i * RW, 0.03, RD / 2 - 0.05]}><boxGeometry args={[RW, 0.05, 0.05]} /><meshBasicMaterial color={r.color} toneMapped={false} /></mesh>
          <Text position={[i * RW, 3.0, -RD / 2 + 0.05]} fontSize={0.38} color={r.color} anchorX="center" letterSpacing={0.15}>{r.name.toUpperCase()}</Text>
          {i > 0 && <Text position={[i * RW - RW / 2 + 0.17, 2.3, -3.6]} rotation-y={Math.PI / 2} fontSize={0.2} maxWidth={3.4} textAlign="center" anchorX="center" color="#94a3b8">{`◄ ${ROOMS[i - 1].name}`}</Text>}
          {i < ROOMS.length - 1 && <Text position={[i * RW + RW / 2 - 0.17, 2.3, -3.6]} rotation-y={-Math.PI / 2} fontSize={0.2} maxWidth={3.4} textAlign="center" anchorX="center" color="#94a3b8">{`${ROOMS[i + 1].name} ►`}</Text>}
          <Rack x={i * RW - 4.5} z={RD / 2 - 0.8} color={r.color} />
          <Rack x={i * RW + 4.5} z={RD / 2 - 0.8} color={r.color} />
          {quality === "high" && <Holo x={i * RW + 4.5} color={r.color} />}
          {/* floor cable runs */}
          <mesh position={[i * RW, 0.02, RD / 2 - 2]}><boxGeometry args={[9, 0.04, 0.08]} /><meshStandardMaterial color="#1e293b" /></mesh>
          {i > 0 && locked[i] && (
            <group position={[i * RW - RW / 2, 0, 0]}>
              <mesh position={[0, 1.8, 0]}><boxGeometry args={[0.12, 3.6, 3.2]} /><meshBasicMaterial color="#ef4444" transparent opacity={0.28} toneMapped={false} /></mesh>
              {[-1, 1].map((k) => (
                <group key={k} rotation-y={(k * Math.PI) / 2} position={[k * -0.08, 0, 0]}>
                  <Text position={[0, 2.0, 0]} fontSize={0.26} color="#fca5a5" anchorX="center">🔒 LOCKED</Text>
                  <Text position={[0, 1.6, 0]} fontSize={0.15} maxWidth={2.8} textAlign="center" color="#e5e7eb" anchorX="center">{`Finish this room's missions to open ${ROOMS[i].name}`}</Text>
                </group>
              ))}
            </group>
          )}
        </group>
      ))}
    </>
  );
}

function Player({ onNear, onRoom, paused }: { onNear: (id: string | null) => void; onRoom: (i: number) => void; paused: boolean }) {
  const { camera, gl } = useThree();
  const settings = useGame((s) => s.settings);
  const yaw = useRef(0), pitch = useRef(0); const pos = useRef(new THREE.Vector3(0, 1.6, 3));
  const near = useRef<string | null>(null); const room = useRef(-1);
  useEffect(() => {
    const mm = (e: MouseEvent) => { if (document.pointerLockElement !== gl.domElement) return; input.lookDX += e.movementX; input.lookDY += e.movementY; };
    const kd = (e: KeyboardEvent) => { input.keys.add(e.code); if (e.code === "KeyE") input.interact = true; };
    const ku = (e: KeyboardEvent) => input.keys.delete(e.code);
    window.addEventListener("mousemove", mm); window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
    return () => { window.removeEventListener("mousemove", mm); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, [gl]);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const sens = 0.0022 * settings.mouseSens;
    yaw.current -= input.lookDX * sens; pitch.current = Math.max(-1.3, Math.min(1.3, pitch.current - input.lookDY * sens));
    input.lookDX = 0; input.lookDY = 0;
    if (!paused) {
      const k = input.keys; let f = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0); let s = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
      f += input.touchMove[1]; s += input.touchMove[0];
      const speed = 3.6 * settings.moveSpeed * (k.has("ShiftLeft") || k.has("ShiftRight") ? 1.8 : 1);
      const sin = Math.sin(yaw.current), cos = Math.cos(yaw.current);
      const len = Math.hypot(f, s) || 1; const fx = f / Math.max(1, len), sx = s / Math.max(1, len);
      let nx = pos.current.x + (-sin * fx + cos * sx) * speed * dt; let nz = pos.current.z + (-cos * fx - sin * sx) * speed * dt;
      [nx, nz] = collide(nx, nz); pos.current.x = nx; pos.current.z = nz;
    }
    camera.position.copy(pos.current);
    camera.rotation.set(pitch.current, yaw.current, 0, "YXZ");
    // nearest station
    let best: string | null = null, bd = 2.6;
    for (const st of LAYOUT.stations) { const d = Math.hypot(st.x - pos.current.x, st.z + 0.5 - pos.current.z); if (d < bd) { bd = d; best = st.id; } }
    if (best !== near.current) { near.current = best; onNear(best); }
    const ri = Math.max(0, Math.min(ROOMS.length - 1, Math.round(pos.current.x / RW)));
    if (ri !== room.current) { room.current = ri; onRoom(ri); }
    if (input.interact) { input.interact = false; if (near.current && !paused) { document.exitPointerLock?.(); input.keys.clear(); useGame.getState().openTerminal(near.current); } }
  });
  return null;
}

// A few background analysts so the lab feels lived in: some walk, some work at side desks.
const CREW = [
  { room: 0, x: -3.5, z: 3.5, walk: 0, color: "#38bdf8" },
  { room: 1, x: 0, z: 2.5, walk: 3.5, color: "#a78bfa" },
  { room: 2, x: 3, z: 3.6, walk: 0, color: "#34d399" },
  { room: 4, x: -2, z: 2.2, walk: 4, color: "#f472b6" },
  { room: 5, x: 2, z: 3.4, walk: 0, color: "#fbbf24" },
];
function Person({ x, z, walk, color, seed }: { x: number; z: number; walk: number; color: string; seed: number }) {
  const g = useRef<THREE.Group>(null); const arm = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.5 + seed;
    if (!g.current) return;
    if (walk) { const p = Math.sin(t); g.current.position.x = x + p * walk; g.current.rotation.y = Math.cos(t) > 0 ? Math.PI / 2 : -Math.PI / 2; g.current.position.y = Math.abs(Math.sin(t * 8)) * 0.04; }
    else if (arm.current) arm.current.rotation.x = -1.1 + Math.sin(t * 9) * 0.12; // typing
  });
  return (
    <group ref={g} position={[x, 0, z]} rotation-y={walk ? 0 : Math.PI}>
      <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.13, 0.15, 0.9, 10]} /><meshStandardMaterial color="#1e293b" roughness={0.8} /></mesh>
      <mesh position={[0, 1.15, 0]}><capsuleGeometry args={[0.22, 0.45, 4, 10]} /><meshStandardMaterial color={color} roughness={0.6} /></mesh>
      <mesh position={[0, 1.72, 0]}><sphereGeometry args={[0.17, 14, 12]} /><meshStandardMaterial color="#e2b48c" roughness={0.7} /></mesh>
      <mesh ref={arm} position={[0.27, 1.2, 0]} rotation-x={walk ? 0 : -1.1}><capsuleGeometry args={[0.06, 0.4, 3, 6]} /><meshStandardMaterial color={color} /></mesh>
      {!walk && (
        <mesh position={[0, 0.75, -0.55]}><boxGeometry args={[1, 0.06, 0.5]} /><meshStandardMaterial color="#1b2536" metalness={0.6} roughness={0.35} /></mesh>
      )}
    </group>
  );
}
function Crew({ quality }: { quality: "low" | "high" }) {
  const list = quality === "high" ? CREW : CREW.slice(0, 3);
  return <>{list.map((c, i) => <Person key={i} x={c.room * RW + c.x} z={c.z} walk={c.walk} color={c.color} seed={i * 1.7} />)}</>;
}

function Ready() {
  const done = useRef(false);
  useFrame(() => { if (!done.current) { done.current = true; document.querySelector("[data-lab]")?.setAttribute("data-scene-ready", "1"); } });
  return null;
}

export function Lab3D({ paused, onNear, onRoom }: { paused: boolean; onNear: (id: string | null) => void; onRoom: (i: number) => void }) {
  const progress = useGame((s) => s.progress); const quality = useGame((s) => s.settings.quality);
  const nextId = nextTask(progress)?.id;
  const locked = ROOMS.map((_, i) => !roomOpen(progress, i));
  lockedRooms.clear(); locked.forEach((l, i) => { if (l) lockedRooms.add(i); });
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);
  return (
    <div data-lab className="absolute inset-0">
      <Canvas dpr={quality === "high" ? [1, 2] : 1} camera={{ fov: 72, near: 0.05, far: 60 }} onCreated={({ gl }) => setCanvasEl(gl.domElement)}
        onClick={() => { if (!paused && canvasEl && window.matchMedia("(pointer: fine)").matches) canvasEl.requestPointerLock?.(); }}>
        <World quality={quality} locked={locked} />
        {LAYOUT.stations.map((s) => { const t = taskById(s.id)!; return <Workstation key={s.id} s={s} done={!!progress?.done[s.id]} locked={!isUnlocked(progress, t)} active={s.id === nextId} />; })}
        <Crew quality={quality} />
        <Player paused={paused} onNear={onNear} onRoom={onRoom} />
        <Ready />
      </Canvas>
    </div>
  );
}

export const playRoomSound = () => sfx("room");
