# Product decisions
Update this record when dc makes or reverses a decision. Link the issue or PR when available. A newer decision wins.

| Area | Approved | Rejected or out of scope |
| --- | --- | --- |
| Chats inbox | **Cloud Frost**: soft matte pills with inline time and unread count ([#848](https://github.com/misereperdue/misereperdue/pull/848)) | Earlier six inbox concepts were declined. Cloud-shaped DM previews were reverted. Other Frostline variants stayed in preview. |
| Open chats | Preserve the established message bubble shape; no bottom site nav in an open conversation | Broad restyles from reference mockups; loading wink |
| Settings | Flat cards and Recessed Off/On notification control ([#847](https://github.com/misereperdue/misereperdue/pull/847)) | Smoke and other heavy glass treatments; one-sheet no-card look |
| Identity | System rounded typography where available; preserve Space Age text and the eyes mark | Changing brand marks, typography exceptions or deployed assets without approval |
| Shop | No Globe card on the Shop page | Restoring the Globe promo without a new decision |
| Power catalog icons | Dark molded glass, smaller glyphs, four shape families plus Glitch, and varied small tilts. Keep Aura and Glitch; use Orbit for Sphere, the H1 connected Watch Cap for Hat, saturated RGB glass with the R6 Channels mark, black Chanel and patterned Louis. No outline on the profile Powers pill. | No changes to avatar effects, account badges, power IDs, balances, prices or ownership. Display names: Chanel, Louis, Dark Ruby. |

- 2026-12-15: Keep the standard text “Chats” heading. The white cloud wordmark was tried and removed at the owner’s request; it is not the inbox title.
- 2026-12-15: Use Lens Dock (option 1) for the avatar crop editor, titled “Adjust”. Keep the circular preview and zoom controls inside the profile Settings sheet rather than a fullscreen orb.
- 2026-12-15: Checkout opens as a minimal full page above its originating Shop view, not a dock morph. Back returns to the product or cart; Stripe Elements and server pricing remain in charge.
- 2026-12-17: Ship the approved compact iPhone Safari install guide on Shop: original light/dark illustrations, a 32px expanded icon, and top-right tap/swipe pagination. Preserve the native install prompt on other browsers; don't reuse reference screenshots.

### Glass HQ controls (2026-12-24)
Use the pinned MIT Glass HQ renderer for dock, selection lenses, chat/Globe surfaces, menu and composer controls, emoji category pills and badges. Use Hugeicons Core Free for dock glyphs. Keep existing navigation, chat authorization, history, and purchase contracts. The plain fallback remains for devices without WebGL2; old shelf decoration, icon atlas and badge star-ring graphics are removed, and fallback DOM is detached when the native tab bar owns rendering. The closing swipe rail is excluded from the optical capture before the message returns. Rollback reference: aceb651995dfc261964750d3b187ea83e9d56ab2.

### 2026-12-24 — Bound Glass HQ on touch devices
The live 0.1.2 engine reconstructs the page behind glass at device pixel
ratio, including repeated invalidations from unrelated animations and toolbar
attribute writes. The build-time, version-checked scheduler patch preserves
the upstream shader and touch spring callbacks, caps optical raster density
at 1.5x on touch devices, limits passive scene draws to 15 Hz and backdrop
recaptures to 10 Hz (20 Hz during native glass motion), and allows new surfaces
and initial readiness to render immediately. A deferred dirty scene keeps
its final update. Desktop retains upstream scheduling and density. The app
no longer requests redundant refreshes or rewrites unchanged button state.
The deterministic budget test is not a measured iPhone frame-rate benchmark;
physical Home Screen testing is still required.

### 2026-12-24 — Retain repeated glass plates on mobile
Text-only bubbles and badge pills now render through Glass HQ with an explicit
theme-only backdrop, never the content of the page. Once the shader frame
is drawn, the exact canvas layer is retained and its GPU surface is removed
from the live renderer. Keep at most 24 retained plates and 1.8 million
pixels, evicting offscreen entries first; an excessive visible surface
stays live instead of thrashing. Cache entries are scoped to DOM elements,
shape, tint, dimensions and theme, cleared when detached/hidden, and never
persisted to disk or shared between messages. Badge holds temporarily
reactivate native interactive glass and restore the original neutral plate.
Nav, menus, chat composer, actions, selectors and desktop rendering remain
live. Real-device GPU/visual testing is still required.

### 2026-12-24 — Replace leftover bubble and menu chrome under Liquid Glass
Chat bubbles, link-embed bubbles, the reply pill, composer, inbox rows, Globe action bars, dock glass, profile sheets, and menus now use the Liquid Glass seat as their own fill. The old sheen, specular rim, frosted blur, dock rim, FM veil, and duplicate menu gradients are removed at the source, so they cannot show through while a surface is warming, scrolling back into view, or waiting for a recapture. Link cards share the same bubble glass as plain text. Rollback remains the previous SW 1456 shell.

### 2026-12-24 — No legacy first-paint flash or competing hold springs
Apply HQ skin in the initial HTML, preload the local renderer, and keep a
neutral theme-matched surface until a sized optical canvas is present.
Remove the legacy inset surfaces from inbox action pucks and exclude their
tray from the optical registry. Inbox rows retain optical glass but let
the existing hold-to-options gesture own the transform. Profile reveal
starts at the originating dock icon rather than a full-width bottom strip;
its return carries the last optical canvas as a transient, ignored layer
and restores the real dock beneath the same reverse animation. User
recordings showed the previous discontinuities; tests cover the prepaint
marker, readiness gate, no tray renderer and reveal geometry. Physical
iPhone re-test remains outstanding.

### 2026-12-24 — Retain inbox and Globe glass plates on iPhone
Live Glass HQ surfaces on repeating Chats inbox rows and Globe post action bars recaptured the page during scroll and
dropped the iPhone Simulator into the low 20s fps. Those rows now keep a retained optical plate after the first real
backdrop frame, then recapture once scrolling settles. Dock, chat header, composer and menus stay live. Light incoming
bubbles use a regular tint so they stay visible on a white page.

### 2026-12-24 — Sleep Glass HQ on iPhone when nothing is moving
Real-iPhone lag remained after inbox plates because the rain canvas kept live dock, header and composer surfaces
recapturing, and the mobile throttle kept the render loop awake. Touch devices now retain those chrome plates, skip
rain-driven recapture, and pause Glass HQ while the page is scrolling.

### 2026-12-24 — Sleep Glass HQ through iPhone scroll even while the dock is driven
The dock tab bar keeps Glass HQ `drive()` active, so the previous scroll sleep never ran and Globe/Shop scroll
still walked the full page. Touch devices now pause the optical engine for the entire `mp-ios-scroll` window,
share quantized plates across matching bubbles/rows, ignore decorative canvases, and pause rain, globes and
dotted wordmarks until scrolling settles. Liquid Glass look stays; physical iPhone re-test is still required.
