export function LogoMark({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-label="CYPHRA logo">
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="64" y2="64">
          <stop offset="0" stopColor="var(--cyan)" />
          <stop offset="0.6" stopColor="var(--blue)" />
          <stop offset="1" stopColor="var(--violet)" />
        </linearGradient>
      </defs>
      <path d="M32 3 57 17.5v29L32 61 7 46.5v-29Z" stroke="url(#lg)" strokeWidth="2.5" />
      <path d="M41 22a12 12 0 1 0 0 20" stroke="var(--cyan)" strokeWidth="4" strokeLinecap="square" />
      <path d="M32 3v10M57 46.5l-8.5-5M7 46.5l8.5-5" stroke="url(#lg)" strokeWidth="2" />
      <circle cx="32" cy="13" r="2" fill="var(--green)" />
      <circle cx="48.5" cy="41.5" r="2" fill="var(--green)" />
      <circle cx="15.5" cy="41.5" r="2" fill="var(--green)" />
      <path d="M33 32h7" stroke="var(--green)" strokeWidth="3" />
    </svg>
  );
}

export function Logo({ size = 48, tagline = true }: { size?: number; tagline?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <LogoMark size={size} />
      <div>
        <div className="font-display font-bold tracking-[0.35em] text-foreground text-glow" style={{ fontSize: size * 0.55 }}>CYPHRA</div>
        {tagline && <div className="font-mono text-[10px] tracking-[0.3em] text-primary">DECODE. EXECUTE. DOMINATE.</div>}
      </div>
    </div>
  );
}
