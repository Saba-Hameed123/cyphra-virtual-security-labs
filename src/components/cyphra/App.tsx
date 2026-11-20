import { useCallback, useEffect, useState } from "react";
import { IntroScreen } from "./IntroScreen";
import { useGame } from "@/game/store";
import { supabase } from "@/integrations/supabase/client";
import { GameView } from "./GameView";
import { TerminalPanel } from "./TerminalPanel";
import { AuthScreen } from "./AuthScreen";
import { AboutScreen, AchievementsScreen, CertificateScreen, ChallengesScreen, Dashboard, LeaderboardScreen, LibraryScreen, MainMenu, MissionsScreen, SettingsScreen } from "./Screens";
import { Award, Trophy, TrendingUp } from "lucide-react";

export function CyphraApp() {
  const [introDone, setIntroDone] = useState(false);
  const finishIntro = useCallback(() => setIntroDone(true), []);
  const { hydrated, hydrate, screen, terminal, toasts, account, progress, celebration, dismissCelebration } = useGame();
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
      if (event === "PASSWORD_RECOVERY") { window.location.assign("/reset-password"); return; }
      if (event === "SIGNED_OUT") useGame.setState({ account: null, progress: null, screen: "menu" });
    });
    return () => { sub.subscription.unsubscribe(); };
  }, []);
  const authReady = useGame((s) => s.authReady);
  if (!introDone) return <IntroScreen onDone={finishIntro} />;
  if (!hydrated || !authReady) return <div className="flex min-h-screen items-center justify-center font-mono text-primary">BOOTING CYPHRA…</div>;
  if (!account) return <AuthScreen />;
  if (!progress) return <div className="flex min-h-screen items-center justify-center font-mono text-primary">LOADING YOUR PROFILE…</div>;
  const S = { menu: MainMenu, lab: GameView, dashboard: Dashboard, missions: MissionsScreen, challenges: ChallengesScreen, library: LibraryScreen, achievements: AchievementsScreen, leaderboard: LeaderboardScreen, settings: SettingsScreen, about: AboutScreen, certificate: CertificateScreen, learn: MainMenu }[screen];
  const CIcon = celebration?.kind === "rank" ? TrendingUp : celebration?.kind === "badge" ? Award : Trophy;
  return (
    <>
      <S />
      {terminal.open && <TerminalPanel />}
      {celebration?.kind === "mission" && (
        <div key={celebration.id} role="dialog" aria-label={celebration.title} className="fixed inset-0 z-[60] flex items-center justify-center overflow-hidden bg-background/90 p-4 backdrop-blur-md">
          <div className="cyber-grid absolute inset-0 opacity-60" />
          <div className="absolute h-72 w-72 rounded-full border-4 border-green animate-burst" />
          <div className="absolute h-72 w-72 rounded-full border-2 border-primary animate-burst [animation-delay:0.6s]" />
          <div className="glass glow-green animate-celebrate relative w-full max-w-2xl rounded-2xl border border-green/60 px-6 py-10 text-center md:px-12 md:py-14">
            <Trophy className="mx-auto mb-4 h-16 w-16 text-green md:h-20 md:w-20" />
            <div className="font-display text-3xl font-bold tracking-[0.15em] text-green md:text-6xl">{celebration.title}</div>
            <div className="mt-3 text-lg md:text-2xl">{celebration.sub}</div>
            {celebration.score != null && <div className="mt-4 font-mono text-xl text-primary md:text-2xl">+{celebration.score} XP earned</div>}
            <button autoFocus onClick={dismissCelebration} className="mt-8 rounded bg-primary px-8 py-3 font-display font-bold tracking-wider text-primary-foreground hover:opacity-90">Continue</button>
          </div>
        </div>
      )}
      {celebration && celebration.kind !== "mission" && (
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
