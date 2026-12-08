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
- Formación keeps the open course and route filter in the URL (`?curso=`, `?ruta=`) so other modules can deep-link; an open course replaces the list as a full screen, never a dialog.
- Concejo room: sample attendees and seat geometry are pure functions in `src/lib/council.ts`; the live simulation (timers, feed, votes) stays in the route so a room's data never depends on render timing.
- Concejo lobby: room data lives in `src/lib/council-rooms.ts`, join/seat rules are pure functions in `src/lib/council.ts`, and the lobby's tab, filters and open room live in the URL (`?vista=`, `?q=`, `?tipo=`, `?estado=`, `?ingreso=`, `?sala=`) so rooms can be deep-linked.
- Concejo state: rooms, the user's memberships and pending join requests live in `app-store` (`council`), not in the route, so admin changes survive moving between modules; each room's live simulation is created lazily in the route.
- Concejo admin: `src/components/council-admin.tsx` renders client-only (Radix Switch hydration) and only calls pure rules in `src/lib/council.ts` (`roomDraftIssues`, `buildRoom`, `approveRequest`, `setRoomLive`); the managed room lives in the URL (`?gestion=`).
- Room video: the room shows `src/components/council-video-demo.tsx` (simulated attendees, optional real camera, stretchable; size clamped by `clampVideoSize` in `src/lib/council.ts`, bounded by the `data-video-bounds` grid). The real Twilio call (`council-video.tsx`, `video.server.ts` Web Crypto token, `getVideoToken`, dynamic `twilio-video` import) stays unmounted until Twilio keys exist; the token function has no caller check until accounts exist.
- Concejo admin forms: creating/editing a room is a full screen (`RoomScreen`), not a dialog; `?gestion=nueva` opens the create screen so it survives reloads and Back.
- Gobierno lab: activities and pure rules (`metricValue`, `presentPlan`, `medalFor`, `spreadRemainder`) live in `src/lib/government.ts` with tests; per-activity progress lives in `app-store` (`gov`) so it survives moving between modules; the open activity and step live in the URL (`?actividad=`, `?paso=`) and a step is reachable only when earlier ones are complete.
- Gobierno admin: activities live in `app-store` (`govActs`, with `published`), never read `GOV_ACTIVITIES` from routes; `src/components/gov-admin.tsx` only calls pure rules in `src/lib/government.ts` (`activityIssues`, `buildActivity`, `duplicateActivity`, `balanceCheck`); the admin screen lives in the URL (`?gestion=lista|nueva|<id>`) and saving an edit resets that activity's run, because its budget keys may change.
- Chess championship (demo): the module needs no sign-in; tournaments, entries and matches live in `app-store` (`chess`) and change only through pure functions in `src/lib/chess-demo.ts` (same rules as the server version, tested), read via `useChessDemo`; rivals are simulated (`src/lib/chess-ai.ts`, driven by timers in the match screen) and rival-vs-rival games resolve when the user finishes that round. Tournament rules are pure in `src/lib/chess-tournament.ts`; the board (`react-chessboard`) is lazy and client-only; open tournament/match live in the URL (`?torneo=`, `?vista=`, `?partida=`).
- Chess live backend stays unmounted, like Twilio: `src/lib/auth.tsx`, `chess-data.ts` hooks, `chess.functions.ts` and `chess.server.ts` (server-validated moves, `chess_*` tables read-only to signed-in users) are kept for a future real multiplayer mode; do not mount sign-in unless the user asks.
- Council video occupies its own full-span grid row and reports expansion to compact the upper panels; reserving layout space prevents resizing from overlapping the chamber or tabs.
