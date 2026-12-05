import { useState } from "react";
import { ShieldCheck, Mail, Lock, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useGame } from "@/game/store";
import { Logo } from "./Logo";

/** Registration is mandatory: a real email (kept private) plus a public display name. */
export function AuthScreen() {
  const [mode, setMode] = useState<"register" | "signin" | "forgot">(() => useGame.getState().authMode);
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    if (mode === "register") {
      const display = name.trim();
      if (!display) { setMsg({ ok: false, text: "Choose a player name for the leaderboard." }); setBusy(false); return; }
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin, data: { display_name: display.slice(0, 30) } } });
      if (error) setMsg({ ok: false, text: error.message });
      else if (!data.session) setMsg({ ok: true, text: "Almost there! Check your email and click the confirmation link, then sign in." });
    } else if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
      setMsg(error ? { ok: false, text: error.message } : { ok: true, text: "Check your email — we sent a link to set a new password." });
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setMsg({ ok: false, text: error.message === "Email not confirmed" ? "Please confirm your email first — check your inbox." : error.message });
    }
    setBusy(false);
  }

  const field = "w-full rounded border bg-background py-2 pl-9 pr-3 outline-none focus:border-primary";
  return (
    <div className="cyber-grid flex min-h-screen items-center justify-center p-4">
      <div className="glass w-full max-w-md space-y-5 rounded-xl p-6">
        <div className="flex justify-center"><Logo size={44} /></div>
        <div className="grid grid-cols-2 gap-1 rounded-lg border p-1 text-sm">
          {(["register", "signin"] as const).map((m) => (
            <button key={m} type="button" onClick={() => { setMode(m); setMsg(null); }} className={"rounded py-2 font-display tracking-wider " + (mode === m || (mode === "forgot" && m === "signin") ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>{m === "register" ? "Register" : "Sign in"}</button>
          ))}
        </div>
        <form onSubmit={submit} className="space-y-3">
          {mode === "register" && (
            <label className="relative block"><User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input required value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="Player name (shown on leaderboard)" className={field} /></label>
          )}
          <label className="relative block"><Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email (required, kept private)" autoComplete="email" className={field} /></label>
          {mode === "forgot" ? (
            <p className="text-sm text-muted-foreground">Enter the email you registered with. We'll send you a link to choose a new password.</p>
          ) : (
            <label className="relative block"><Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input required type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (6+ characters)" autoComplete={mode === "register" ? "new-password" : "current-password"} className={field} /></label>
          )}
          {msg && <p className={"rounded p-2 text-sm " + (msg.ok ? "bg-green/10 text-green" : "bg-destructive/10 text-destructive")}>{msg.text}</p>}
          <button disabled={busy} className="w-full rounded bg-primary py-2.5 font-bold text-primary-foreground disabled:opacity-50">{busy ? "Please wait…" : mode === "register" ? "Create player" : mode === "forgot" ? "Send reset link" : "Sign in"}</button>
          {mode === "register" && <button type="button" onClick={() => { setMode("signin"); setMsg(null); }} className="w-full text-center text-sm text-primary hover:underline">Already have an account? Choose sign in</button>}
          {mode === "signin" && <button type="button" onClick={() => { setMode("forgot"); setMsg(null); }} className="w-full text-center text-sm text-primary hover:underline">Forgot password?</button>}
          {mode === "forgot" && <button type="button" onClick={() => { setMode("signin"); setMsg(null); }} className="w-full text-center text-sm text-muted-foreground hover:text-foreground">Back to sign in</button>}
        </form>
        <div className="flex gap-3 rounded-lg border border-green/30 bg-green/5 p-3 text-xs text-muted-foreground">
          <ShieldCheck className="h-5 w-5 shrink-0 text-green" />
          <p><b className="text-foreground">Your information stays confidential.</b> Your email is never shown on the leaderboard or to other players — only the game administrator can see it, to know who registered. Only your player name and scores are public. We never share or sell your data.</p>
        </div>
      </div>
    </div>
  );
}
