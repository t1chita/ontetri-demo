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

## Application architecture

- Keep service URLs and pilot validation in src/lib/ontetri.ts so all public screens share one contract.
- Fetch quotes through a public server function with runtime validation and a timeout; the browser must not depend on upstream CORS.
- The waitlist permits insert only with explicit consent and exposes no visitor read/update/delete policy; registration does not require an account.
- Keep the requested marketing content on the single index page and the privacy policy on /privacy.
- Keep presentation motion lightweight with IntersectionObserver, CSS and requestAnimationFrame, honoring prefers-reduced-motion; no animation framework is needed for this site.
- Present index content as accessible hash-controlled chapter tabs in a viewport-height shell; preserve panel state, keep the glass dock stationary, and allow native overflow only inside the main content region so long sections remain accessible.
- Keep the transfer journey in a self-contained accessible step-tab component; illustrative payment and arrival states must never initiate a transfer.
- Site copy lives in per-component `copy = { ka, en }` objects read via `useLang()` from src/lib/i18n.ts (localStorage-backed, Georgian on SSR) — keeps both languages side by side without a routing change.
- Card total comes from the quote API's `cardTotalEur`; `cardTotal()` derives it from the 2% rule only when the API omits it.
