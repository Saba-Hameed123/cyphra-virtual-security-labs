import { useEffect } from "react";
import { useGame } from "@/game/store";
import { supabase } from "@/integrations/supabase/client";
import { GameView } from "./GameView";
import { TerminalPanel } from "./TerminalPanel";
import { AuthScreen } from "./AuthScreen";
import { AboutScreen, AchievementsScreen, CertificateScreen, ChallengesScreen, Dashboard, LeaderboardScreen, LibraryScreen, MainMenu, MissionsScreen, SettingsScreen } from "./Screens";
import { Award, Trophy, TrendingUp } from "lucide-react";

export function CyphraApp() {
  const { hydrated, hydrate, screen, terminal, toasts, account, progress, celebration } = useGame();
  useEffect(() => { hydrate(); }, [hydrate]);
  useEffect(() => {
    const st = useGame.getState;
    const fromUser = (u: { id: string; email?: string; user_metadata?: Record<string, unknown> }) => ({ id: u.id, name: String(u.user_metadata?.["display_name"] ?? u.email?.split("@")[0] ?? "Operator") });
    supabase.auth.getUser().then(({ data }) => {
      if (data.user && st().account?.id !== data.user.id) void st().signIn(fromUser(data.user));
      useGame.setState({ authReady: true });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session?.user && st().account?.id !== session.user.id) void st().signIn(fromUser(session.user));
      if (event === "SIGNED_OUT") useGame.setState({ account: null, progress: null, screen: "menu" });
    });
    return () => { sub.subscription.unsubscribe(); };
  }, []);
  const authReady = useGame((s) => s.authReady);
  if (!hydrated || !authReady) return <div className="flex min-h-screen items-center justify-center font-mono text-primary">BOOTING CYPHRA…</div>;
  if (!account) return <AuthScreen />;
  if (!progress) return <div className="flex min-h-screen items-center justify-center font-mono text-primary">LOADING YOUR PROFILE…</div>;
  const S = { menu: MainMenu, lab: GameView, dashboard: Dashboard, missions: MissionsScreen, challenges: ChallengesScreen, library: LibraryScreen, achievements: AchievementsScreen, leaderboard: LeaderboardScreen, settings: SettingsScreen, about: AboutScreen, certificate: CertificateScreen, learn: MainMenu }[screen];
  const CIcon = celebration?.kind === "rank" ? TrendingUp : celebration?.kind === "badge" ? Award : Trophy;
  return (
    <>
      <S />
      {terminal.open && <TerminalPanel />}
      {celebration && (
        <div key={celebration.id} className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center">
          <div className="absolute h-64 w-64 rounded-full border-4 border-green animate-burst" />
          <div className="glass glow-green animate-celebrate rounded-2xl border border-green/60 px-10 py-6 text-center">
            <CIcon className="mx-auto mb-2 h-10 w-10 text-green" />
            <div className="font-display text-3xl font-bold tracking-[0.2em] text-green">{celebration.title}</div>
            <div className="mt-1 text-lg">{celebration.sub}</div>
          </div>
        </div>
      )}
      <div className="pointer-events-none fixed right-3 top-20 z-50 flex w-72 flex-col gap-2 md:w-80">
        {toasts.map((t) => (
          <div key={t.id} className={"glass animate-toast rounded-lg border-l-4 px-3 py-2 text-sm " + { xp: "border-l-green", loss: "border-l-destructive", ach: "border-l-accent", rank: "border-l-primary", info: "border-l-muted-foreground" }[t.kind]}>{t.text}</div>
        ))}
      </div>
    </>
  );
}
