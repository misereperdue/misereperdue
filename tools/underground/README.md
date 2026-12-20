# UNDERGROUND by MISÈRE PERDUE · Alpha 01

[Staging entrance](https://codex-underground-alpha.misereperdue.pages.dev/underground/) · [Tracking issue](https://github.com/misereperdue/misereperdue/issues/1163)

## Play

Use the stick or WASD. Drag the club to look around, pinch to zoom, tap the eyes to recenter. The right staircase starts above the front booth. Follow it toward the DJ to reach the mezzanine. Try the four wardrobe switches, quick chat and Dance. Tap the note to start the original synthesized loop. For a room test use two browser windows on the staging alias. Each guest has an isolated temporary identity. The local indicator means the socket is disconnected and only a movement rehearsal is available.

## Boundaries

The website branch adds a static game under /underground/ and one Pages relay at /underground/room. The room accepts the staging origin only. The single isolated Cloudflare Worker mp-underground-alpha uses a SQLite-backed Club Durable Object. It verifies an existing same-origin chat_token against Misery GET /api/me on join and accepts a numeric numId including zero. It never returns a bearer token in snapshots. Browser storage is origin-scoped. A production sign-in does not travel to Pages. Do not copy credentials into the preview. Anonymous staging guests and authenticated members have separate visibility. The origin check is routing, not authentication. Never use guests for purchases or privileged actions.

At most 24 clients share the process, 15 updates per second. Server applies movement, collision, action limits and four clothing bits. Invalid sessions fail closed. Verified wear masks survive reconnect in isolated storage. Resume is best effort for 90 seconds while the object is awake. Guests lose their identity after a full reload. Presence and chat are ephemeral. Quick chat only, local mute. Revalidation of active sessions, robust cross-device logout, reports, blocking and abuse tooling remain release gates.

No production Worker configuration, currency, D1 tables or balances change. Combat, free text, jobs, Stars, shopping, inventory beyond the starter set, trading, suites, crews, quests and other floors remain disabled or absent. The album of visual references is the target for art review. The slice needs additional human modeling, footwear and textile work, dance poses, lighting, room scale, wall occlusion and mobile performance work. It is a fictional interpretation of public venue photos.

## Blender studio

Use Blender 4.3.2 from repository root. Run `blender -b -t 4 --python-exit-code 1 -P tools/underground/factory.py`. Outputs include the club, resident, four wardrobe GLBs, chain, bottle and lounge. Set UG_SOURCE to an absolute directory for the editable master and turntables, default /tmp/underground-master. UG_PHOTOS optionally accepts an OS path list of approved study images. Never commit packed private references. The universal rig uses six rigid attachment pivots in metres, Y upstage and Z vertical in Blender. Runtime joint matrices drive the indexed mesh after glTF axis conversion. Geometry is authored by script. Before regeneration save any manual edits as separate versions. Serve the repository with `python3 -m http.server 8714` and run `node tools/underground/icons.cjs` using Playwright and CHROMIUM_PATH. The neutral orthographic pass outputs transparent icons and eight-angle strips. Character movement uses 3D joint motion, not baked sprite animations.

For each supplied photo set, keep rights, source, views and assumptions in a private folder. Example job.json

    {"id":"study-01","template":"lounge","source":"Owner reference 01","license":"Private study","photos":["front.jpg","side.jpg"],"assumptions":"Confirm rear depth","scale":[1,1,1],"palette":{"66315d":"322257"}}

Run `blender -b /path/Underground-v1.blend --python-exit-code 1 -P tools/underground/variants.py -- /private/job.json`. The variant passes use existing topology and palette overrides. A Blender artist must fit the silhouette, add details, reconstruct unseen surfaces and re-export after changes. Inspect all views, hands, seams and feet against the original and in motion. Approve dimensions and rights before assigning an inventory ID. This is assisted modeling, not automatic reconstruction.

## Provenance

- Original Blender geometry, shader code, animation, synthesized loop, controls and room code for this project. The four supplied concepts were visual references only.
- [44 Toronto gallery](https://44toronto.club/gallery-main) and [corporate photos](https://44toronto.club/corporate) informed the bar, lighting and booths. No photographs are bundled. Dimensions, mezzanine and circulation are design assumptions. Venue naming and commercial design permissions remain open.
- Nike product references and asset IDs in items.json. Independent studies, no license to ship branded items assumed. Inspect fit, silhouette and marks before approval.
- Existing Misery splash-eyes.png supplied by the site. Three.js 0.160.0, BufferGeometryUtils and GLTFLoader under the [vendored MIT license](../../vendor/three-0.160.0/LICENSE). Loader imports adjusted for local modules.

## Operations

Run `node --test tools/underground/sim.test.mjs`. In an isolated development environment use Wrangler 4 with `wrangler dev --local --port 8791 -c tools/underground/wrangler.toml`. Run test-room.cjs and load.cjs separately with ws. Run identity.cjs with miniflare 3.20250718.3 and no production network. For mobile.cjs set UG_PAGE to the preview, MP_ENGINE to webkit or chromium, CHROMIUM_PATH as needed. Optional UG_PROXY is for a testing proxy, never provide production sessions. Test clients use anonymous sessions.

Deployment is preview only. No main merge. The first staging upload registered Club as a new SQLite class, tag v1. For changes use only this isolated Worker, preserve its namespace and deploy the preview branch separately. To withdraw, disable the Worker subdomain, remove the Pages preview deployments and branch alias, and retain isolated records pending owner retention instructions. For a faulty update roll the Worker back to its last verified version and revert the branch commits. Require art signoff, security and rights review, a real session test, physical iOS Safari and Home Screen tests and a separate production authorization.

## Camera and cast · Alpha 02

Drag or pinch and hold to look around. Releasing the final camera pointer returns to the original yaw, pitch and zoom around the player's current position. The stick stays independent. Taking hold again interrupts the spring immediately. Wheel zoom has a short idle delay. Reduced motion skips the return animation.

After editing the resident model, run the Blender export and icons pass above, then `node tools/underground/atlas.cjs` against localhost:8714. This bakes the actual game poses into 64×96 cells for 16 angles. Recheck the sheet layout after cast changes. Distant staff use this sheet at normal tilt. Zoomed, steep or shallow views use the full rig. Players always use live rigs. Test with `node --test tools/underground/*.test.mjs`. The Playwright script `node tools/underground/bench.cjs 8714` samples warm-up, rest and orbit for six seconds each. It reports average FPS, 95th percentile frame time in milliseconds and the last HUD sample. Repeat with MP_ENGINE=webkit. Compare on the same machine and viewport, running browsers separately.
