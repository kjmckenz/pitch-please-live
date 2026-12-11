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
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Backend is the owner's own external Supabase project, never Lovable Cloud. Why: the owner chose it explicitly; do not call `supabase--enable`.
- Feedback moderation, question rotation and pitch-limit rules live as pure functions in `src/lib/moderation.ts`, `src/lib/questions.ts` and `src/lib/pitch-rules.ts`, with tests in `src/test/`. Why: the browser form and the server check must apply the same rules; the server check is the one that counts.
- The theme is dark-only, defined in `:root` of `src/styles.css`. Why: screens are used in dimmed event rooms and on a projector.
- Tables are locked (RLS on, no browser policies); all reads and writes go through server functions in `src/lib/*.functions.ts` that call helpers in `*.server.ts` using the admin client. Why: moderation, limits and the "only while live" rule must be enforced on the server, and audience members have no account.
- Host/moderator functions use `requireSupabaseAuth` and check the caller's role from `user_roles` with the caller's own client before any admin-client work. Roles are granted by matching a confirmed email to `staff_invites`.
- `src/lib/auth-attacher.ts` (registered in `src/start.ts`) sends the session token with server function calls. Why: this user-managed Supabase project has no generated attacher.
- Live screens poll every few seconds with React Query `refetchInterval`; no realtime subscriptions. Why: the owner asked for a simple refresh.
- Dates are formatted in a fixed time zone in `src/lib/format.ts`. Why: server-rendered and browser output must match.
- Pitcher prompts are written by the AI gateway in `src/lib/insights.server.ts` and cached per pitch in `pitch_insights`; when to rewrite and the on-screen limits are pure functions in `src/lib/prompt-rules.ts`. The pitcher screen triggers the rewrite and the server re-checks the rule and takes a per-pitch turn. Why: polls must stay fast and one pitch must never run parallel AI calls.
- The AI only ever receives feedback with status `visible`. Why: flagged or hidden notes must not reach the pitcher in any form.
