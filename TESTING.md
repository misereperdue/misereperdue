# Testing and release checklist
1. **Baseline:** Inspect the existing code and relevant GitHub work. Capture the current behavior and list affected surfaces before editing.
2. **Static checks:** Run `npm ci`, `npm run build`, `npm run verify`, `npm run check`, `node tools/design-lint.mjs` and `git diff --check`. Do not increase the design lint count. Bump relevant asset and service-worker pins together. Never reuse a published asset pin for different bytes, including after a rollback. Verify changed assets at their exact live pinned URLs.
3. **Visual checks:** Render the actual application with synthetic data in light and dark mode. Inspect screenshots at iPhone widths (390 CSS px and a narrower 360 CSS px spot check). Check text truncation, tap targets, scrolling, touch gestures, safe areas and theme parity.
4. **Behavior:** Use Playwright Chromium and WebKit when available. Verify transitions, reduced motion, keyboard open/close, focus, cold/warm loads, recovery from failed requests, console errors and mobile frame pacing where relevant. Run nearby `tools/test-*.cjs` tests, e.g. chat first-frame/keyboard/replies, cart preview, or product motion.
5. **Device verification:** Headless WebKit does not prove iOS Safari or standalone Home Screen behavior. Check iPhone Safari and the installed Home Screen app for keyboard, safe areas and resumed sessions when a device is available. Use an iPhone 12 mini or comparable older device for performance verification. Mark any untested case explicitly.
6. **Protected flows:** Use fixtures, never real charges or real test accounts. Verify access and regression risks for authentication, payments, Stars, VIP and private data.
7. **Release:** Put major changes on preview branches. Fix regressions before release. Require approval for major production changes and separate approval for any Worker deploy. Preserve a rollback reference, wait for checks, then verify the deployed revision and live pins. Report only what was observed.

### iPhone Home Screen bottom band
On an affected physical iPhone, an opt-in diagnostic showed the dock at its correct inset from the WebKit viewport. A fixed edge marker also painted above the physical screen bottom, where layout and visual viewport agreed. Do not use negative dock offsets or force scroll to compensate for area the installed browser did not give the page. Test in both Safari and the installed app to distinguish a native inset from an in-page positioning bug. See [WebKit bug 313800](https://bugs.webkit.org/show_bug.cgi?id=313800) for the comparable platform issue.

The Rain Edge preview was verified on the affected physical iPhone: setting the installed app's root and body to 100vh restored the full viewport without replacing the translucent status area. Preserve viewport-fit=cover, the translucent status-bar setting, and the installed-only height gate. For regression checks use the existing Home Screen icon after an app-shell refresh; verify launch, resume and keyboard dismissal in both themes.

### Chat photo attachments and Everypower
Run `MP_ATTACH_TEST=1 node tools/test-chat-pocket.cjs` in both browser engines for bottom-left alignment, uncropped mixed ratios, rail position, swipe direction, focus and the final DM payload. Set `MP_ATTACH_VIDEO` to a local MP4 to exercise video metadata and previews, or use `MP_STANDALONE=1 MP_EP_KEYBOARD=1` to exercise pasted photos with the simulated keyboard.

Run `tools/test-chat-mini-link-and-powers.cjs` in Chromium and WebKit. It uses synthetic accounts and a mocked upload to check the + → Add media picker, clipboard files and items, draft-only attachment behavior, menu glyphs, and star drift with reduced-motion disabled and enabled. On a physical iPhone, also check Copy Photo → Paste and the native photo-source chooser in Safari and the Home Screen app; an OS picker or paste prompt is outside the page's control.

### Avatar crop editor
Run `tools/test-avatar-lens-dock.cjs` with Chromium. It opens the actual Settings picker, uses a bundled fixture photo, checks compact light/dark layouts and tap targets, and exercises zoom, simulated pinch, keyboard movement, reset, cancel, and a mocked 256×256 save.

### Shop checkout page
Run `tools/test-pay-sheet.cjs` with fixture Stripe and Worker responses. Cover entry and Back, wallet and card choices, declines, quote and shipping changes, billing/renewal, and order confirmation. Use Stripe test-mode credentials for physical iPhone wallet, keyboard, redirect and retry checks; never use a live charge for QA.

### Profile DM and Stars 3D
Run `tools/test-profile-tap-touch.cjs` to open a Globe author’s profile, tap **DM**, and confirm the direct conversation opens rather than the Globe whisper composer. Run `tools/test-stars-images.cjs` with WebGL in both themes to select the chip packs and drag to rotate. At 3× device resolution the mobile viewer should retain the full 3× CSS resolution and original edge detail; pace the idle spin at 30 fps without slowing an active drag, and pause work when offscreen or covered. Browser emulation does not substitute for frame timing on a physical iPhone.

### Checkout order summary, delivery bubbles and touch focus
Use `tools/test-pay-sheet.cjs` with synthetic Stripe and Worker responses. Check Shop and Bag entry and exit, swiping over a field versus tapping it, promo apply/invalid/remove, receipt-email draft retention, discount/totals and full-width payment methods. Confirm the Shop countdown material on the promo button and separate inset shipping, address and email groups without dividers. Review transparent product images in light and dark. Native iPhone keyboard and wallet still need device verification.

### Stars checkout carousel and chat info pills
Regression checks: `tools/test-pay-sheet.cjs` covers a compact moving Powers rail above the order, its borderless active tile and absence of a play/pause control, the stable header during vertical scrolling, and the smaller etched promo control. `tools/test-profile-tap-touch.cjs` checks the inline primary badge, original gold VIP facets, and stacked Globe presence while preserving up-swipe dismissal and DM routing. `tools/test-chat-mini-link-and-powers.cjs` checks that the legacy icon updater leaves all 16 Everypower stars in place and that reduced motion stays static.

### Reply and reactions with the keyboard open
Run `tools/test-chat-keyboard.cjs` in WebKit. With a draft in the focused composer, long-press a visible message, react or tap Reply, and verify that the draft, caret focus and keyboard placement are preserved. Check that a keyboard viewport update keeps the pill anchored. On a physical iPhone, repeat in Safari and from the Home Screen, then swipe down to dismiss the keyboard.

For the iPhone Reply jump, also run `MP_TEST_REC_PAN=1 node tools/test-chat-keyboard.cjs`. This shifts the visible viewport independently of the document and checks that the header and composer stay attached to the visible edges without moving the document or losing focus. On a real iPhone, repeat after opening Reply on an older message, then scroll the conversation with the keyboard still open.

Run `node tools/test-chat-keyboard-scroll.cjs` in WebKit and Chromium (`MP_ENGINE=chromium`). It feeds progressive viewport frames through the actual chat to check first-frame tracking and dismissal both before and after WebKit releases textarea focus. The document must not scroll until dismissal, and the draft and transcript anchor must survive. On a physical iPhone, repeat normal and rapid open/Done, in both Safari and the Home Screen app; desktop WebKit does not reproduce native keyboard timing or viewport pan precisely.

The composer leaves 6px to the reported iOS accessory edge in both layout models (`MP_TEST_CHAT_ACCESSORY=1 node tools/test-chat-keyboard.cjs`). Dark chat keeps its native navy beneath the composer without an outer shadow band. The iOS accessory itself remains system-rendered.

Prepare the transcript before the keyboard’s first viewport event. A short iOS tap on the empty real textarea parks it during the native focus reveal; existing text, long presses, and active caret placement stay native. Both Done-first and blur-first dismissal use the same visible header transition. Simulate a stale vertical offset and a displaced fixed layer at full height: header and composer must stay aligned while the viewport settles. Rapid reopening cancels the outgoing state; Reduce Motion keeps the header fully visible.

The chat Plus menu opens above the composer without dismissing a software keyboard. Test touch open, toggle, outside tap, Escape and Add media. Keep the textarea focused and do not lock document scroll when the transcript already owns scroll. With the keyboard closed, Plus still uses its ordinary scroll lock.

### Globe header touch targets
Run `tools/test-globe-header-touch.cjs` in mobile WebKit. Check the upper and lower edges of For You, Following, Saved and Search in both themes, that the controls clear the safe area, and that the frosted paint and the gap around Search don't intercept other taps. On a physical iPhone, verify both Safari and the installed Home Screen app around the Dynamic Island.

### Incoming messages and scrollback
Run `tools/test-chat-incoming-edge.cjs` in mobile WebKit. It checks that catch-up batches and socket messages keep the latest bubble clear of the composer in DMs and Globe chat, including during a typing indicator. Scroll back while a snapshot is in flight and check the conversation doesn't jump when the new messages arrive.

Run `tools/test-chat-long-history.cjs` for progressively loaded history, scroll anchor, and back/reopen. Test receipts and Globe unread at the visible edge, while reading older messages, and during Back with `tools/test-chat-keyboard-scroll.cjs`, `tools/test-plain-dm-receipts.cjs` and `tools/test-globe-unread.cjs`. A reconnect response must preserve the visible row even when the reader moved after requesting it.

### Switching chats with drafts, quotes, and media
Run `tools/test-chat-draft-lanes.cjs` through solo, group and Globe. A saved draft restores its original quote and text only in its own conversation, including a quote-only draft, and never restores a removed parent. Typing grows the composer as before; opening an existing draft uses the navigation animation without a competing height animation. Run `tools/test-chat-replies.cjs` with the keyboard open and closed, and `tools/test-chat-control-kernels.cjs` to cover canceled reaction holds, selecting the right attachment, and restoring a canceled dismiss gesture.

### Swipe out of a chat and share music
Run `tools/test-page-swipe.cjs` with WebKit in browser and simulated Home Screen modes, in both themes and with reduced motion. Swipe right on a message to verify the brief timeline drag with fixed chat controls, retreat to cancel, and check that lifting the finger lets the timeline fade while the inbox eases in. The inbox must start before chat disappears; it is one real, inert inbox during the handoff and becomes interactive in place, with no blank frame or stacked page drag. The aged-inbox fixture forces a refresh and checks it starts after the inbox settles, not during the glide. Verify that the Back button in DMs and Globe uses the same release and inbox handoff as swipe-back, starting from rest. The installed edge, vertical scroll and carousels still behave independently. Real iOS edge gesture timing and frame pacing need a physical device.

Run `tools/test-listen-from-chat.cjs` with synthetic responses. Share music in Globe, a solo DM and a group, and assert that only public shares use the public send route and Listening status. Check that a private share whose conversation changed before Send does not leave the client.

### Frame pacing during navigation
Run `tools/test-page-swipe.cjs` in WebKit for light, dark simulated Home Screen, and reduced motion. The touch-burst check sends 18 samples in one frame and verifies chat route scans don't scale with sample count. Keep the original inbox glide, canceled swipe, and fixed controls intact. Run `tools/test-product-open-motion.cjs` for the gallery and VIP entrance, and repeat with `MP_GATE_ONLY=1` to verify a cached model mounts only after the existing transition, not before the page is active. Check `tools/test-settings-menu-motion.cjs` for nested menus. Use a physical iPhone to assess frame pacing; headless WebKit checks behavior and timing contracts, not the device frame rate.

### Open a conversation from Chats
Run `tools/test-chat-first-frame.cjs` and `tools/test-chat-skeleton.cjs` in WebKit. Verify the tapped tile and conversation name are visible from the first frame, the capsule stays solid through most of its travel and seats at the real info pill without the pill appearing ahead of it, and a cold history response does not paint during that handoff. Check that cached messages do not wait and that a stalled compositor or Reduce Motion leaves the real controls available.

### Misère Emoji Pocket
Run `tools/test-chat-pocket.cjs` against synthetic members with mobile WebKit. The v61 pack must have 61 entries and no incense, Recents is first, the two-row native rail scrolls only horizontally and highlights the next category immediately after the previous glyphs, with no viewport-sized gap, the sparkle stays beside Send and preserves native textarea focus before touch-generated click, the actual composer stays put when the tray opens and closes, and a selected emoji stays in its DM and renders inline. Recheck the deferred catalogue, keyboard open while picking, repeated tap and reduce motion on a physical iPhone in Safari and Home Screen; older font engines fall back to the text name in the draft. Asset source: user-supplied Emojis-61-v3.zip; regenerate with `python tools/build-misere-emoji.py Emojis-61-v3.zip`. Preserve v61 catalogue order if appending entries so existing drafts keep their glyphs.

For picker motion regressions, quickly reverse a close and verify that no old finish callback hides the reopened tray. Check that the incoming category artwork stays still as the native rail crosses the seam, and that the tray follows Reduce Motion. A mixed native/custom two-line draft uses a 30px line pitch only while custom glyphs are present; preserve visible spacing in that draft and both picker rows.

With `MP_EP_KEYBOARD=1`, test the picker against a panned visual viewport. Opening lifts the transcript visually without changing the document scroll position, scroll range, header, or composer. The picker must not request document smooth scrolling. With `MP_LONG_HISTORY=1`, opening and closing while reading older messages must preserve that position. Recheck the actual keyboard with the app installed on a physical iPhone.

With `MP_EP_CLAMP=1`, verify short custom-emoji and mixed messages do not show See more, while genuinely clipped icon runs and long plain text do. Repeat with `MP_EP_COLD_CLAMP=1` to hold the catalogue until after DM history arrives.

With `MP_EP_SIZE=1`, verify only messages containing one or two emoji enlarge, including mixed native/custom pairs and native flags, skin tones and families. Compare with three emoji, text captions, unknown custom tokens and links. Repeat with the catalogue delayed.

With `MP_CHAT_WRAP=1`, verify short text-only bubbles tighten to the widest rendered line without adding a line or splitting a word. Confirm portrait-to-wide reflow, both conversation sides, and unchanged link cards and See more.

Cruiser extension: Garage and All include Toronto Police cruiser at the appended slot (U+E13D); the 61 prior IDs and glyphs do not move. The picker test selects it and checks its token in the existing DM after selecting an older custom emoji. Rebuild the pack with the existing v61 source ZIP and the approved separate PNG named Toronto-Police-Cruiser.png.

The picker always opens at Recents, including on a fresh account with no recent selections, after visiting another category, and on a quick close/reopen. Recents occupies its own first viewport and All stays reachable by tab and horizontal swipe.

The 74-v3 chat-history source pack adds 13 assets to the already-live 62, keeping the separately shipped cruiser. Verify 75 tiles, both sides of the fifth-atlas boundary, frozen prior glyphs, and mixed older/new picks serializing in the same DM.

The 75-image chat-history source pack updates the Cuban chain and Diamond grillz in place, so earlier messages use the new art at the same IDs. Yorkdale is appended at U+E14B; verify 76 total, both existing tokens still resolve, and a mixed cruiser/Yorkdale message stays in its DM.

With `MP_EP_INLINE=1`, verify CN Tower, Rogers Centre and Yorkdale share a baseline with native emoji; narrow sprites advance by their visible width rather than a square while keeping their displayed size. Atlas pixels and picker spacing do not change. Check the native composer’s narrow glyphs and text line spacing as well.

Globe custom emoji: run `node tools/test-globe-emoji.cjs` with Playwright installed (optionally `MP_ENGINE=webkit`). The offline fixture checks post and reply pickers, missing @/# tools, caret focus, shared Recents, inline rendering with mentions/tags, wire length limits, and failed-send draft restoration in light and dark. The Chats picker is covered separately by `tools/test-chat-pocket.cjs`.

Globe post morph regression: the collapsed-to-emoji tap must fully measure the open picker in the card’s single height animation; focus must move the toolbar without staggered delays. The Globe fixture checks both paths, interruption, and reduced motion.

Car key extension: Vehicles include Maybach, BMW, Porsche, Range Rover, Rolls-Royce, and Bentley at U+E14C–U+E151. The Chats fixture checks all six named entries and mappings, and inserts Bentley from the sixth atlas. Preserve all previous IDs, glyph positions, and art when extending the pack.

Category icon tabs: the shared Chats and Globe fixtures verify the icon-only rail, accessible names and selection, and the active category changing at a horizontal seam. Recents uses a clock, and the eight named collections use their existing artwork. There is no All tab or duplicate gallery.

Globe toolbar: the shared composer fixture verifies the selected category grows without reflow, new media/GIF controls, no new-poll control, and music only on posts. Replies store a validated Klipy URL as a standalone final line in the existing reply text field. Check GIF-only and captioned replies, rendering in both reply surfaces, edit preservation, failure restoration, and the existing wire-length limit. Legacy clients may show a plain link.


### Globe song picker and VIP product turntable
Run `tools/test-globe-song-sheet.cjs` in mobile WebKit and Chromium. The sheet fits an empty or short list, shows up to four songs before scrolling, and grows or shrinks as search, loading and errors replace recents. With the simulated keyboard open, confirm the sheet stays within the visual viewport.

Run `tools/test-vip-product-motion.cjs` with WebGL in Chromium: the Shop VIP card holds its opening pose for the same idle delay as Stars and Mask, eases to its default pitch after a drag and then resumes spinning. Reduce Motion disables automatic rotation without disabling drag. The checkout preview keeps its independent rotation behavior.

### Large media draft (do not deploy without Worker and storage guard)
Run `node --test tools/test-media-200mb.cjs`. Chat and Globe add up original
attachment bytes, including pending draft uploads, before sending. Keep the
existing attachment layouts and limits. The paired Worker test writes a
200,000,000-byte synthetic file in local R2 and verifies byte-range playback.
Before releasing, test Add media, paste, removing a pending upload, and
sending a mixed batch on iPhone. Pause uploads before the shared allowance is
exhausted; never delete previously sent media to stay in budget.

Emoji-picker grouping: run `node --test tools/test-emoji-picker-order.cjs`.
Chat and Globe share the grouped display order inside each category. Recents
does not use that order. Do not reorder the v61 catalog, which maps sent
tokens and typed glyph indexes to the original icon art.

### Shop install guide
Run `MP_ENGINE=webkit node tools/test-shop-install-guide.cjs` with Playwright installed (or `MP_ENGINE=chromium`). Checks cover light/dark, narrow iPhone widths, slide navigation and collapse, installed-state hiding, and the Android prompt and alternate browser fallback. The test uses synthetic responses and does not install the app.

### Globe post return

Run `MP_POST_RETURN=1 node tools/test-page-swipe.cjs` with Chromium and
`MP_ENGINE=webkit`. Repeat with `MP_REDUCE=1`. The synthetic 60-post list
checks tap and swipe exits, drag continuity, a single 340 ms handoff, preserved
scroll position, unchanged card reuse and offscreen effect suspension.

### Globe tab entry

Run `MP_GLOBE_ENTRY=1 node tools/test-page-swipe.cjs` (also with
`MP_ENGINE=webkit MP_STANDALONE=1`). The long-feed fixture exercises the real
dock tap and page swipe, verifies that only visible feed content gets the
entry glide, and checks that offscreen cards and Globe chrome stay out of it.
Use `MP_REDUCE=1` to verify the static path.

For VIP, `node tools/test-vip-cold-open.cjs` holds the model request to confirm
the main product stage never inserts a temporary still. The Shop entry test
also checks that a missing WebGL context still gets static artwork and that
the model begins mounting while the existing product entrance plays.

The Globe entry fixture includes a large first photo with glass controls.
It verifies that the card translates at the original pace without animating
group opacity or sampling live backdrop blur, and that glass returns on settle.

### Header weather

`node tools/test-rain-render.cjs` checks lightweight batched streaks, the mobile canvas
resolution cap, a stationary sky during flashes, and reduced motion in both themes.
`node tools/test-rain-isolation.cjs chromium` (or `webkit`) checks worker isolation
and pixel parity between the worker and the main-thread fallback in reduced motion.

### Chat surface (#1220)
Run MP_SURFACE=1 MP_LONG_HISTORY=1 MP_EP_KEYBOARD=1 node tools/test-chat-pocket.cjs, then repeat with MP_ENGINE=webkit. Test MP_STANDALONE=1 MP_REDUCE=1 MP_THEME=dark as well. Run the same fixture without MP_SURFACE for emoji and separately with MP_ATTACH_TEST=1. The surface path mocks disappearing-message and grim capabilities. It checks navigation and cues only, not backend delivery.
On iPhone Safari and installed PWA, check long histories, rapid Back with the keyboard up, changing orientation, reply targets, media, group management, grim and reconnect after suspension. Compare against main before approval.

For #1220, run MP_ENGINE=chromium MP_CHECK_LAYOUT=1 node tools/test-chat-long-history.cjs to sample the actual scrolling transcript for 75 frames and verify the picker resumes. Repeat tools/test-chat-keyboard-scroll.cjs with MP_CHAT_CYCLES=2 for alternating short and long threads. Retain the default run for progressive viewport and unread checks.
