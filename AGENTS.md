<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## CYPHRA architecture
- Read public leaderboard fields through the fixed public_leaderboard RPC; profiles SELECT is owner-only so saved progress never becomes public.
- The startup ident is isolated in IntroScreen; its gesture-started audio is disposed on exit so gameplay and saved progress remain unchanged.
- Game rules live in `src/game/*` (pure TS: virtual FS, terminal interpreter, mission data/validators, XP rules); UI/3D only render that state, so validations stay testable in `src/test/game.test.ts`.
- Single `/` route (ssr:false) switches screens via the zustand store; progress persists in localStorage, so no backend is needed for single-player.
- The terminal never touches the host: every command is implemented in `src/game/terminal.ts`.
- Firewall rules are task-local shell state, with shared address/containment rules in `src/game/network.ts`; numbered workstation status derives from persisted task completion, never a separate UI flag.
- tsconfig has noUncheckedIndexedAccess/exactOptionalPropertyTypes off: game code indexes fixed tables heavily and validators guard at runtime.
