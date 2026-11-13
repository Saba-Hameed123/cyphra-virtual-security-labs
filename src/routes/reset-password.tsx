import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/cyphra/Logo";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Reset your password — CYPHRA" },
      { name: "description", content: "Choose a new password for your CYPHRA player account." },
      { property: "og:title", content: "Reset your CYPHRA password" },
      { property: "og:description", content: "Set a new password and get back to the CYPHRA cyber lab." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const [ready, setReady] = useState<"wait" | "ok" | "invalid">("wait");
  const [pw, setPw] = useState(""); const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady("ok");
    });
    // The recovery link signs the player in; give the link a moment to be read.
    const t = setTimeout(() => {
      void supabase.auth.getSession().then(({ data }) => setReady((r) => (r === "ok" || data.session ? "ok" : "invalid")));
    }, 1500);
    return () => { clearTimeout(t); sub.subscription.unsubscribe(); };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    if (pw !== pw2) { setMsg({ ok: false, text: "The two passwords don't match." }); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) setMsg({ ok: false, text: error.message });
    else { setDone(true); setMsg({ ok: true, text: "Password changed! You're signed in." }); }
  }

  const field = "w-full rounded border bg-background py-2 pl-9 pr-3 outline-none focus:border-primary";
  return (
    <div className="cyber-grid flex min-h-screen items-center justify-center p-4">
      <div className="glass w-full max-w-md space-y-5 rounded-xl p-6">
        <div className="flex justify-center"><Logo size={44} /></div>
        <h1 className="text-center font-display text-xl font-bold tracking-wider">Set a new password</h1>
        {ready === "wait" && <p className="text-center font-mono text-sm text-primary">Checking your reset link…</p>}
        {ready === "invalid" && (
          <div className="space-y-3 text-center text-sm">
            <p className="text-destructive">This reset link is invalid or has expired.</p>
            <Link to="/" className="inline-block rounded bg-primary px-4 py-2 font-bold text-primary-foreground">Back to sign in</Link>
          </div>
        )}
        {ready === "ok" && !done && (
          <form onSubmit={submit} className="space-y-3">
            <label className="relative block"><Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input required type="password" minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password (6+ characters)" autoComplete="new-password" className={field} /></label>
            <label className="relative block"><Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input required type="password" minLength={6} value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="Repeat new password" autoComplete="new-password" className={field} /></label>
            {msg && <p className={"rounded p-2 text-sm " + (msg.ok ? "bg-green/10 text-green" : "bg-destructive/10 text-destructive")}>{msg.text}</p>}
            <button disabled={busy} className="w-full rounded bg-primary py-2.5 font-bold text-primary-foreground disabled:opacity-50">{busy ? "Please wait…" : "Save new password"}</button>
          </form>
        )}
        {done && (
          <div className="space-y-3 text-center">
            {msg && <p className="rounded bg-green/10 p-2 text-sm text-green">{msg.text}</p>}
            <Link to="/" className="inline-block rounded bg-primary px-6 py-2 font-bold text-primary-foreground">Play CYPHRA</Link>
          </div>
        )}
      </div>
    </div>
  );
}
