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

## Architecture

- Keep 3D scene choreography deterministic in pure `src/lib/story-timeline.ts` and bind Three.js rendering to it in `src/lib/garden-scene.ts` so timeline scrubbing, scene jumps, and unit tests stay decoupled from WebGL.
- Deform the supplied walking artwork with timeline-driven ankle/knee weights and world-anchored stance feet; do not simulate walking by rocking a rigid image, because it makes the couple float.
- The walking couple uses front-facing artwork (`couple-front-walking.webp`) with all four feet visible; legs are split at per-person UV seams in `WALK_LAYOUT`, so update those values whenever the artwork changes.
- The camera never follows the mouse; pointer input is only used for taps, because the user wants the scene to stay still under mouse movement.
- In development, use `window.__garden.seek(seconds)` to freeze the live timeline and `[data-scene-ready]` to wait for the first loaded frame, so visual checks reach reproducible poses without adding controls to the invitation.

- Hold playback at the fully covered butterfly finale instead of looping, so a later page transition can reuse the opaque end frame.
