# Alpha 01 review

Tested against staging branch runtime cc961829. No production merge.

| Check | Evidence and limits |
|---|---|
| Simulation | 4/4 Node tests. Four free bits, speed limits, wall, stage, booth and stair tests including rail and return. Incomplete fine collision for stools, ropes, decorations, player overlap and diagonal approaches. |
| Sessions | Two synthetic identities via Miniflare and mocked /api/me. Valid numeric ID zero, invalid bearer rejection, no internal keys in snapshots and wardrobe restoration after reconnect passed. No real login, account switching or revocation tested on iOS. |
| Network | Two real WebSocket clients via staging Pages relay. Movement, quick chat, dance, clothing, disconnect, short guest resume and empty login rejection passed. Local workerd with 24 moving clients and 25th rejected. Median welcome 14 ms, p95 41 ms over loopback. No production latency inference, sustained soak, or 100-player claim. |
| WebKit and Chromium | Playwright 375×812 mobile touch contexts, staging guest session. Toggled each item off and on, danced, orbited, recentered, moved the stick, received quick chat, toggled audio, checked horizontal fit and uncaught errors. Synthetic two-finger pinch on Chromium only. Audio toggle checked, sound quality not measured. Cloud software-rendered HUD samples after interaction 18 and 8 FPS respectively. The 60 FPS goal is open. No physical Safari, older iPhone, PWA safe area, low memory, keyboard, battery or thermal validation. |
| Assets | Blender 4.3.2 generated master, independent GLBs, icons and eight-angle still strips. A sample reference import and lounge palette export produced a second editable file. Procedural templates need an artist pass. No exhaustive garment clipping or motion validation. |
| Visual review | JPEG cutaway informed black surround, purple tiers, miniature figures and stair silhouette. Stage, balconies, shelving, brass lighting and booths echo the lighting in the club concept. The current scene has fewer guests, less reflective flooring and simpler seating and hair than approved. Portrait view keeps controls below the club per brief. Character studies have less facial, textile, outsole, accessory and pose detail than the approved lineup. No art signoff. |
| Website | npm run check returned zero errors and warnings. Only game paths, tooling and the staging room route added. |

## Next gates

1. Review this slice against the owner’s benchmark. Obtain alternate views and permission for brand and venue details. Refit garment patterns and hands and polish dance cycles and occlusion.
2. Validate on actual iPhones, especially 12 mini. Profile sustained GPU frame times moving and at rest. Test installed display, rotation, safe areas, interruption and rejoin.
3. Arrange staging-only authorized account login, full moderation and session invalidation. Keep Stars disabled until ledger and trading safety are separately tested.
4. Extend club areas and gameplay only after art approval. See README for scope, controls, recovery and service boundaries.

## Alpha 02 · staging runtime 84779088

Compared Alpha 01 (68e0f5b7) with Alpha 02 on the same cloud computer. Playwright mobile emulation, 375×812 viewport and 375×532 canvas, one stationary player plus the club cast. One six-second sample per phase after six seconds of warm-up with adaptive resolution. The original app HUD readings above measured a different workload.

| Browser | Idle FPS before → after | Orbit FPS before → after | Orbit p95 frame time |
|---|---:|---:|---:|
| WebKit | 54.5 → 55.6 | 21.8 → 44.8 | 76 → 32 ms |
| Chromium | 19.8 → 45.6 | 9.6 → 18.1 | 200 → 83 ms |

These are development measurements. Results vary with graphics tier and host load. Real iPhone Safari and the installed app remain untested. The 60 FPS target remains open.

Camera tests cover 12/30/60/120 Hz returns, interruption, shortest angle and reduced motion. The cached staff poses reduce geometry at normal zoom. They have discrete facing and animation steps, unlike nearby rigs. Blender changes include the mask binding, clothing seams, shoe trim, DJ headphones and accessories. Additional art direction and rights review are still required.

The Pages staging alias passed the portrait checks in WebKit and Chromium with camera pose instrumentation. The drag changed orientation and returned to its original pose without a reset tap. Chromium also passed a two-finger pinch and automatic zoom return. The stick did not change the resting angle. WebKit screenshots include the held and released views. Physical multi-touch still needs device confirmation.
