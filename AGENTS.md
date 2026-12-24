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
- Public marketing pages share `src/components/site/*` and copy in `src/lib/site-content.ts`; header and footer live in `__root.tsx`. Why: one place per shared piece until content moves to admin-managed data.
- Single dark theme defined on `:root` in `src/styles.css`; no light mode. Why: the brand is dark-only.
- Accounts and sign-in run on the owner's Appwrite project, reached from the browser through `src/lib/appwrite.ts`; sign-in state comes from `useAuth` (`src/hooks/use-auth.tsx`). Lovable Cloud is enabled (owner's choice) for app data and server-side work; do not move sign-in to it unless the owner asks. Why: the owner chose Appwrite for accounts, then switched Cloud on.
- Account preferences (`accountType`, `grade`, `school`) are self-reported and user-editable: never use them for access checks; permissions must come from server-set Appwrite labels or teams. Why: anyone can change their own preferences.
