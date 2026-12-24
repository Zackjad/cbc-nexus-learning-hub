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
- Backend is Lovable Cloud (accounts, database); Appwrite was removed. `AuthProvider` in `src/hooks/use-auth.tsx` holds the app's only auth listener; signed-in pages live under `src/routes/_authenticated/`. Why: the owner moved everything to Cloud.
- Profile fields (`account_type`, `grade`, `school`) are self-reported and user-editable: never use them for access checks; permissions come from `public.user_roles` via `is_admin()`/`has_role()`; roles are granted only from the backend, or reserved by email in `pending_role_grants` and applied on email confirmation. Why: anyone can change their own profile.
