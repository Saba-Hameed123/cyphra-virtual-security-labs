import { useEffect } from "react";
import { useGame } from "@/game/store";
import { GameView } from "./GameView";
import { TerminalPanel } from "./TerminalPanel";
import { AboutScreen, AchievementsScreen, CertificateScreen, ChallengesScreen, Dashboard, LeaderboardScreen, LibraryScreen, MainMenu, MissionsScreen, SettingsScreen } from "./Screens";

export function CyphraApp() {
  const { hydrated, hydrate, screen, terminal, toasts } = useGame();
  useEffect(() => { hydrate(); }, [hydrate]);
  if (!hydrated) return <div className="flex min-h-screen items-center justify-center font-mono text-primary">BOOTING CYPHRA…</div>;
  const S = { menu: MainMenu, lab: GameView, dashboard: Dashboard, missions: MissionsScreen, challenges: ChallengesScreen, library: LibraryScreen, achievements: AchievementsScreen, leaderboard: LeaderboardScreen, settings: SettingsScreen, about: AboutScreen, certificate: CertificateScreen, learn: MainMenu }[screen];
  return (
    <>
      <S />
      {terminal.open && <TerminalPanel />}
      <div className="pointer-events-none fixed right-3 top-20 z-50 flex w-80 flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className={"glass animate-toast rounded-lg border-l-4 px-3 py-2 text-sm " + { xp: "border-l-green", loss: "border-l-destructive", ach: "border-l-accent", rank: "border-l-primary", info: "border-l-muted-foreground" }[t.kind]}>{t.text}</div>
        ))}
      </div>
    </>
  );
}
