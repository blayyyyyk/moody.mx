# moody.mx

## Poster edition frontend

The site's frontend is the framework-free poster edition in `src/site/`, ported from the Chromatic Grain experiment.
- **Rendering:** the app router (`src/app/page.tsx`, `src/app/projects/[slug]/page.tsx`) renders a skeleton plus `SiteBoot`, which imports `src/site/main.ts` or `src/site/post.ts` in the browser.
- **Content:** server data comes from the existing fetchers through `src/lib/site-content.ts`.
- **APIs:** the Spotify, MAL, README and photo-upload routes are unchanged.
- **Older components:** the React components under `src/app/clientComponents` and `serverComponents` that the new frontend does not use remain until they are cleaned up separately.
- **Telemetry:** refresh the MarI/O Kart chart data with `node scripts/extract-kart-telemetry.mjs [runsDir]`.

## Design and documentation

In-page scrolling lists (Music, Manga/Anime, Projects) must hand scrolling back to the page at their top and bottom, so do not give them `overscroll-behavior: contain`. Only drawers and dialogs contain overscroll.

Read `DESIGN.md` before changing frontend layout, styling, or motion. It is the visual authority for Blake's personal portfolio. Keep additional durable project guidance in this file rather than creating separate product, design-contract, or completion-report documents.

## Section ribbons

Each main section (About through Photos) is wrapped in `RibbonSection` with its title. They are drawn live on canvas, not video: a band in the page surface color with 1px primary edges along both sides, and the uppercase title in primary tiled along it and scrolled as a marquee. Shapes are seeded by the title and section size, and some ribbons curl into a single loop.

- Ribbons must not obstruct reading. The default is `settle`: while the page scrolls, ribbons weave over alternating bordered cards; once scrolling stops for 0.9s, the layer above the content fades out. At rest, ribbons show only in gutters and open space, so content is unobstructed.
- Blake compared alternatives on 2026-10-18 with `?ribbons=` (comma-separated: `weave`, `visuals`, `fade`, `settle`, `clear`) and chose `settle`. At rest it covers 0% of on-screen text; always-on weaving covered about 11% on desktop. `visuals` routes ribbons over only `[data-ribbon-visual]` elements (headings, portrait, camera strip, photos, turntable, book/GPU) and keeps `[data-ribbon-under]` text (titles, captions, metadata) on top. `clear` eases ribbons away from a hovered or focused target. Keep those tags when editing the tagged components.
- Depth comes from two layers. The back layer sits behind the content with every card (all four borders, at least 96 × 40px, outermost only) and visual erased. The front layer sits above the content. Panels stay transparent; do not add backgrounds to fake occlusion.
- A loop's exit must draw over its entry, so ribbons render in chunks that overlap their joins. Glyphs are placed from one precomputed arc-length table per ribbon, which keeps the marquee continuous across chunks.
- Do not move the marquee back to SVG `textPath`: Firefox re-lays out the text on every offset change, which dropped the page to about 20fps. Canvases are 512px tiles that scroll natively with the section; only tiles near the viewport keep pixel buffers and redraw.
- Both layers are `aria-hidden`, ignore pointer events, and have `data-ribbon-layer`. The marquee pauses offscreen and in hidden tabs. Under reduced motion it keeps a slow drift (one third speed), matching the ASCII hero. Model snapshot tests hide the ribbons, because those snapshots verify the wireframes.

## Photos

Use three-column natural-aspect masonry with a sparse, random selection of double-width photos on each page load. Select featured IDs server-side so hydration, resizing, and drawer interactions keep the same selection. Preserve primary-colored square frames, compact desktop gutters, hairline mobile gaps, original image colors, and existing drawers. New uploads should flow without manual placement.

The first row contains equal-width top, side, and front outline SVG views of the Sony α7 III with an attached FE 28–70mm lens. Render them as one bordered strip with 1px primary-color dividers. Keep the views and camera lettering vector-based, using the same neutral line-art treatment as the turntable.

The camera illustrations use the approved 12° hidden-line traces from `a7.glb`, with a separate vector-lettering layer. Keep their geometry unchanged when editing markings. Commit `c5c0a75` checkpoints the unlettered traces after the main rebase; `camera:lettering` verifies those source hashes before regenerating the annotated assets.

## Owner photo uploads

- Footer Google sign-in is restricted to the verified account in `PHOTO_ADMIN_EMAIL`. Provider tokens remain server-only inside encrypted HttpOnly sessions; every upload request verifies ownership and uses the configured gallery folder.
- Configure the Google OAuth Web client with `${siteOrigin}/api/auth/callback/google`, enable Drive API, and use `.env.example` for variable names. `NEXTAUTH_URL` must match that environment's registered origin. `photo:auth:setup` initializes local session settings without printing credentials.
- EXIF edits run locally in a worker and are read back before upload. JPEG/PNG pixels are not recompressed. RAW uploads retain the edited RAW and add a JPEG companion; only the JPEG enters the gallery. Other embedded metadata stays in the original file.
- Drive uploads use resumable 2 MB chunks and owner-bound encrypted tickets. Completed uploads invalidate the cached photo feed; keep Google's metadata caching for normal visitors. Test writes with fixtures, not Blake's live gallery.
- `predev`/`prebuild` prepare the self-hosted WASM tools; these large assets load only when the owner opens the editor. Keep setup guidance here rather than creating extra documents.

## Music

- Preserve the desktop one-viewport composition: history/search at left, top track above top artist in the middle, and a top-down Sony PS-LX310BT line-art turntable at right. Mobile flows vertically. Music's anchor must clear the sticky navigation.
- The turntable follows Spotify playback: while playing, a line-art record and its circular album-art label rotate clockwise beneath the arm. The label occupies the center third of the record's diameter. When idle, remove the record and park the arm. Machine outlines and lettering remain vector paths; respect reduced motion.
- Leave the turntable area unframed; align the player's left and right edges with the bordered “Playing now” panel below.
- Use primary-color separators and square-cropped, bordered artwork. History uses floating square up/down controls instead of a visible scrollbar; their visibility follows scroll boundaries.
- Public visitors recommend tracks to **Blake's** queue, without signing in. The invitation is “recommend me three songs.”
- The allowance is three successful additions per rolling hour, shared across visitors. Blake explicitly chose **no persistent storage or IP tracking**. The in-memory implementation is best-effort per server instance; restarts and separate Vercel instances do not share its budget. Reserve slots before asynchronous writes and release them on failure.
- Spotify's short-term favorites are roughly four-week affinity rankings, not calendar-month totals or exact play counts. Refreshing is polling, not a push stream.

## Spotify connection and deployment

For initial authorization or revoked credentials:

1. Configure the server-only variables listed in `.env.example` in `.env.local`. Register `http://127.0.0.1:4381/callback` in the Spotify developer app; its loopback IP matters.
2. Run `npm run spotify:connect` and authorize Blake's account. Completion means the helper has saved a nonempty refresh token in `.env.local`. Restart the local server afterward.
3. Sync all three Spotify values to Vercel's linked `portfolio` project for the required environments, keeping values out of output and Git. Verify remote values before declaring them synchronized. Environment changes take effect on the next deployment.

Queue writes require an active Spotify player on Blake's Premium account. Verify queue behavior with the mocked tests rather than adding real songs. Browser fixtures are synthetic, not evidence of a live connection.

Keep `.env.local` as the local environment source: pull Vercel values through a temporary file and merge private local overrides so an environment pull cannot erase a freshly authorized token. Existing GitHub/Google credentials supply the other portfolio sections.

## Performance

- Runtime wireframe assets are generated from the original STLs with `npm run models:prepare`. Preserve those source assets. The generator simplifies the solid mesh while retaining original sharp outlines; `public/models/manifest.json` records source hashes and error bounds.
- Keep STL parsing, vertex welding, and edge generation offline. Runtime decoding creates typed-array views into the downloaded buffer without reconstructing geometry.
- Mount model renderers near the viewport and pause offscreen, hidden-tab, and reduced-motion animation. Verify first load and first scroll so deferred loading does not just postpone a stall.
- Below 640px the ASCII hero uses 5px characters with a 0.5px gap (desktop: 13.3px with a 3px gap). This gives phones about 110 columns, so the contour lines resolve instead of reading as noise.
- The ASCII hero stays alive while visible: full motion normally, slow drift without pointer distortion under reduced motion. Pause it offscreen and in hidden tabs, resuming without a time jump.
- Measure production builds on a consistent browser/device setup. `perf:measure` reports local lab measurements, not real-user guarantees. Preserve the initial identity/links, ASCII landscape, and model appearance while optimizing.
- `npm run test:performance` and `npm run perf:measure` build against synthetic GitHub/Google fixtures in `.next-performance`, so book, GPU, and photo coverage cannot disappear with missing credentials or contaminate a production build. `perf:measure` enforces the checked-in local budgets; set `PERF_ASSERT=0` only for exploratory measurements.

## Manga / Anime

- MAL account: `TheSwiginator`. Show the full public lists, sorted by personal score descending; zero/missing scores are unrated and sort last. Ties use alphabetical title order. Manga rows show cover, title, rating, then chapter progress; anime uses episodes. MAL totals of zero mean unknown, displayed as `?`.
- Match Music's three-column desktop composition: manga, anime, then the latest updated in-progress entry from each list under “Currently into.” Show MAL update dates; these are list activity, not proof of recent reading/watching. Keep the shared Heading, neutral panels, hidden list scrollbars and square boundary-aware chevrons.
- Visitor recommendations add only new titles to Plan to Read / Plan to Watch. Check uncached authorized `my_list_status` before writing and reject existing entries. MAL provides no atomic insert-if-absent operation; external list edits can race that check. Verify writes with mocks rather than modifying Blake's real lists.
- Three successful recommendations per rolling hour are shared across both lists and all visitors, separate from Music's budget. Reserve before asynchronous calls and release on failure. The budget and duplicate locks are best-effort per instance, without IP tracking or persistent storage.
- Public reads need only server-only `MAL_CLIENT_ID`. Recommendations also require `MAL_CLIENT_SECRET` and `MAL_REFRESH_TOKEN`. Register `http://127.0.0.1:4382/callback` in the MAL app and run `npm run mal:connect`; the helper verifies TheSwiginator before saving the token. `MAL_ENV_DIR` selects the existing checkout's environment directory when working in an isolated worktree. Restart the server after authorization.
- MAL refresh tokens expire after approximately one month. Refreshed tokens stay in server memory; the deployed environment token still expires, so renew authorization and synchronize all three MAL variables before that deadline. Environment changes require redeployment. Keep tokens out of client responses, logs, and Git. A published branch alone does not configure live recommendations.
