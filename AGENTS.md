<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Responsive rule: app overlays use dynamic viewport height and safe-area padding; dense header rows use shrink-safe grids.
- Shared progress: XP, course progress, profile, community projects and challenges live in `src/lib/app-store.tsx` (context mounted in `app.tsx`); modules call `gain()`/`set()` instead of local toasts, so the header, Inicio, Logros and Perfil stay in sync.
- Pure rules (levels, council role permissions, budget validation) live in `src/lib/progress.ts` with tests in `src/test/`; run `bunx vitest run`.
- Formación keeps the open course and route filter in the URL (`?curso=`, `?ruta=`) so other modules can deep-link.
- Concejo room: sample attendees and seat geometry are pure functions in `src/lib/council.ts`; the live simulation (timers, feed, votes) stays in the route so a room's data never depends on render timing.
- Concejo lobby: room data lives in `src/lib/council-rooms.ts`, join/seat rules are pure functions in `src/lib/council.ts`, and the lobby's tab, filters and open room live in the URL (`?vista=`, `?q=`, `?tipo=`, `?estado=`, `?ingreso=`, `?sala=`) so rooms can be deep-linked.
