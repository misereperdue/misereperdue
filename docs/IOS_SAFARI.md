# iOS Safari and iPhone Simulator findings

Reference for agents changing mobile UI, CSS, Chat, Globe, the dock or animations. It collects what the
iPhone 18 Pro Simulator (Mobile Safari / WebKit) and dc's real iPhone showed on Dec 19, 2026, from
PRs [#1152](https://github.com/misereperdue/misereperdue/pull/1152),
[#1153](https://github.com/misereperdue/misereperdue/pull/1153),
[#1154](https://github.com/misereperdue/misereperdue/pull/1154) and
[#1155](https://github.com/misereperdue/misereperdue/pull/1155). Each rule gives the trap and the fix that shipped.

## 1. What dc sees, and what desktop tests miss

- dc reviews on a real iPhone, in iOS Safari and the Home Screen app, in light and dark. What he sees includes the
  Dynamic Island and status bar, safe-area insets, and the software keyboard with `visualViewport`.
- Desktop Chromium, and even headless WebKit at iPhone width, miss real Mobile Safari behaviour: keyboard offsets
  from `visualViewport`, rubber-band overscroll dragging fixed elements, live `backdrop-filter` jank while scrolling,
  content painting under the Dynamic Island, touch-scroll paint flashes, and first-paint order of deferred scripts.
- Two bugs that passed desktop checks only showed up on dc's iPhone: the reply bar shifted off to the right (#1153)
  and the reply bar floating too high above the keyboard (#1154). Treat a green headless run as necessary, not sufficient.

## 2. The CSS minifier can break `var()` fallbacks

**Trap.** `npm run build` minifies `src/css/site.css` with clean-css (level 1). clean-css can strip the unit from a
`0px` fallback inside `var()`. #1152 wrote the source as

```css
transform: translateX(-50%) translateY(calc(-1 * var(--rb-lift, 0px)));
```

and the shipped `css/site.css` had `var(--rb-lift, 0)`. At rest `--rb-lift` is unset, so `translateY()` got a
unitless `0`, which it rejects. The whole `transform` became invalid, so the `translateX(-50%)` centering was lost
too, and on the iPhone the Globe post reply bar (`.fd-compose.fd-rbar`) sat halfway off to the right. With the
keyboard up `--rb-lift` is a px value, so it looked fine there.

**Verified with the repo's clean-css:** `transform: translateY(calc(-1 * var(--x, 0px)))` and a plain `width: var(--x, 0px)`
lose the unit. The separate `translate: 0 calc(-1 * var(--x, 0px))` property keeps it.

**Rules**
- Don't put a unit-dependent `var()` fallback inside a `transform` function. Keep positioning (`transform: translateX(-50%)`)
  and motion (`translate: 0 calc(...)`) on separate properties, and transition the property that moves
  (`transition: translate .3s ...`). The toast and the reply bar both do this now.
- After `npm run build`, inspect the built `css/*.css` for your selectors, especially the resting state where the variable is unset.
- Check the resting state and the active state separately.

## 3. Keyboard lift and `visualViewport`

**Globe post reply bar (`.fd-compose.fd-rbar`, `src/js/feed.js`).**
- At rest the bar sits above the bottom dock through its CSS `bottom`.
- The old code set `bottom = k + 8`, which *replaced* that resting offset. #1152 moved the lift to
  `translate: 0 calc(-1 * var(--rb-lift))`, which is *added on top of* the resting `bottom`. Setting `--rb-lift` to `k + 8`
  therefore floated the bar about 68px (the dock height) too high above the keyboard.
- Fix (#1154): lift only by the difference, `Math.max(0, k + 8 - restingBottom)`. The resting `bottom` is read with
  `getComputedStyle(f).bottom` before `.is-kb` is added and cached on `f._rbRest` while the keyboard is up. The bar's
  bottom edge lands 8px above the keyboard, and at rest it stays 8px above the dock.
- Rule: when you move a lift from `bottom`/`top` to a transform, check whether the old value replaced the resting offset
  or added to it, and subtract the resting offset if needed.

**Chat transcript behind the floating pills (`css/chat-keyboard-scroll.css`, `src/js/chat.js`).**
- With the keyboard up, the isolated transcript (`.chat-msgs[data-chat-inner-scroll]`) ended above the reply bar and prefix
  pill. The page background showed in the gap below it, so the reply line, prefix pill and composer pill looked like they
  had a solid band behind them while scrolling.
- Fix (#1155): the transcript runs down under the reply line, prefix pill and composer to the bottom of the composer pill.
  `chat.js` sets `--mp-chat-under` to the composer height. The height adds `+ var(--mp-chat-under, 0px)`, and the bottom
  padding adds `var(--reply-h) + var(--chat-command-h) + var(--mp-chat-under)` so the newest message still rests above the
  reply bar. `--mp-chat-under` is removed when the isolated layout closes.
- Rule: floating glass pills need content scrolling behind them. Don't end a scroll container at the top of a floating bar.

**Leaving a chat with the keyboard open.**
- Tapping Back with the keyboard up left the isolated keyboard transcript's tall flow spacer in place after the view
  switched to the inbox. The inbox was laid out below that spacer, off screen, until iOS finished closing the keyboard,
  which showed as a blank flash.
- Fix (#1155): on `mp-chat-view-change`, if the view is back on the inbox (`!composerVisible()`) while the keyboard
  layout is still active (`mpKeyboardHistory`), drop it right away with `mpKeyboardScrollClose(false)`.
- Rule: when leaving a keyboard-aware view, reset its layout state on the view change, not when the keyboard finishes closing.

## 4. Safe areas, status bar, Dynamic Island and the dock

- **Top status bar / Dynamic Island.** Scrolled Shop, Globe and Chat content used to paint through the clock and Dynamic
  Island. `#mp-status-fade` (#1152, in `index.html` and `src/css/site.css`) is a fixed, `pointer-events: none` strip at
  the top, `height: calc(env(safe-area-inset-top, 0px) + 8px)`, `z-index: 46`. It uses gradients (dark `#050b21`, light
  `#b7c2d3`) that fade out at the bottom, not a flat `background-color`, so Safari doesn't flatten it into a second
  status-bar strip. Its z-index is above the full-screen dock scrim (44), which iOS keeps composited even at opacity 0.
  Keep new fixed top UI clear of it, and check it in both themes while scrolling.
- **Bottom dock.** Fixed bottom UI must clear the dock (`env(safe-area-inset-bottom)` + dock height, via `--mpd-clear`).
  The offline banner (`.mp-offline-banner`) sat under the dock because its inline `bottom` overrode the dock clearance;
  it now uses `bottom: calc(var(--mpd-clear) + 6px)`. Watch for inline styles overriding clearance rules.
- **Rubber-band overscroll.** On iOS the document rubber-band moves `position: fixed` elements with it. On the Globe post
  thread (`#forum.on .fd-detail`) swiping dragged the fixed dock and reply bar up off the bottom edge. Fix (#1154):

  ```css
  html:has(#forum.on .fd-detail),
  body:has(#forum.on .fd-detail) { overscroll-behavior-y: none; }
  ```

  The Globe list already did this (`html:has(#forum.on.is-globe-list)`). Don't disable the bounce on views that rely on
  pull-to-refresh; `src/css/site.css` notes that overscroll is left alone on some views so pull-to-refresh can run.

## 5. GPU and scroll performance on iOS

- **No per-frame layout loops.** The toast used to measure layout in a `requestAnimationFrame` loop for as long as it was
  up. #1152 made it follow the dock only while the dock is moving (kicked by resize, scroll, `hashchange` and
  `visualViewport` events) and stop afterwards.
- **Animate composited properties, not layout.** Move things with `transform` / `translate` instead of animating
  `top`, `bottom`, `left`, `margin` or `height`. Changed in #1152:
  - toast: `bottom` → `translate` driven by `--toast-lift`
  - Globe reply bar: `bottom` → `--rb-lift` (see section 3 for the offset correction)
  - dock inner circles (`.nv-in`) and You status marks (`.nv-marks`): `left`/`top` → `transform: translate3d(...)`
  - music sheet (`.chat-plus-menu.chat-pbig-music`): no longer transitions `height`
- **Live `backdrop-filter` while scrolling.** iOS repaints every frosted card on each scroll frame. `chat.js` (#1152) adds
  `mp-ios-scroll` to `<html>` on scroll (capture, passive) and removes it 140ms after scrolling stops. While it is set,
  repeating cards drop the live blur:

  ```css
  html.mp-ios-scroll :is(.card, .forum-thread-row, .forum-post, .forum-discuss, .fd-ac, .dz-card, .dz-person,
    .product-card.is-vip, .product-card.is-stars) { -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }
  ```

  Add new repeating frosted cards to that list. The resting glass comes back when scrolling stops.
- **Don't scale things that hold text.** Globe search and the chat header keep their width springs. A scaled chat header
  squashed the title on iOS, and a full-width search clip dropped taps.
- **Glass HQ live surfaces while scrolling.** On the iPhone Simulator, Chats inbox rows and Globe post action bars were
  live WebGL surfaces. Each one recaptured the page, including the rain canvas, on the Glass HQ loop. Inbox scroll sat
  near 22 fps with 7 live surfaces. Keep repeating inbox rows and post bars as retained optical plates on touch devices:
  capture once, unregister the live surface, and recapture after scroll settles. Dock, header, composer and menus stay
  live. Light incoming bubbles need a regular tint; clear glass on a white page disappears.
- **Chat transcript under the floating header.** Mobile Chat uses an inner scrollport. Its top padding has to clear the
  glass header (`safe-area + 118px`), or the first visible bubble sits under the pill.
- **Glass HQ must sleep on iPhone.** After #1230 the Simulator still ran 120–260 `requestAnimationFrame` callbacks a
  second, thousands of `getBoundingClientRect` / `getComputedStyle` calls, and 50–160 `texImage2D` uploads a second.
  The rain canvas dirtied every live surface every frame, and a throttled draw returned true so the loop never slept.
  On touch devices, cache header, composer, menus and dock chrome as plates, ignore rain for glass capture, sleep the
  renderer while `mp-ios-scroll` is set, and recapture settled plates one per frame.
- **Dock `drive()` kept Glass HQ awake.** The tab bar holds a live `drive()` for its whole lifetime. The earlier
  scroll sleep required that drive map to be empty, so Globe and Shop scroll still recaptured the full page
  (Simulator Globe scroll: 12k `getBoundingClientRect` / 16k `getComputedStyle`). On touch, sleep the engine for
  the whole `mp-ios-scroll` window, treat only pointer animations as interactive, share quantized optical plates,
  ignore decorative canvases, and pause rain / globes / dotted wordmarks while the page is moving.

## 6. First paint: no placeholder-to-real snap

- **Trap.** The Chats Globe tile (`chat-globe-wire.js`) loaded with `defer`, after `dms.js`, and the canvas waited for the
  IntersectionObserver callback and the next animation frame before drawing. If the canvas had no box yet, the draw was
  skipped and never retried. Until the first frame, the flat 2D fallback SVG showed, then snapped to the moving globe.
- **Fix (#1155):** the script loads without `defer`, right before `dms.js` (`index.html`). The first frame is drawn as soon as
  the canvas mounts, even off screen. A ResizeObserver draws right away, before paint, if the canvas wasn't ready, and a
  short retry covers a canvas with no box yet.
- **Rule:** an above-the-fold animated canvas or WebGL view must not depend on `defer` + IntersectionObserver + a later
  frame when a static fallback is visible first. Load it before its consumer and draw frame 1 on mount. The same idea
  applies to the Mask first paint (#1150), which bakes stills that match the first WebGL pose.

## 7. How to test, and the pre-merge checklist

The simulator pass used the macOS iPhone 18 Pro Simulator running Mobile Safari, in light and dark, with signed-in
Globe and Chat served from a local mock signed-in server, because real production accounts must not be used for tests
(see the checklist's "mocked tests only"). It covered Shop, the product page, the Globe feed, a Globe thread, the Chat
inbox, a Globe room, the emoji picker, the keyboard, misery fm and the You pill. dc's own iPhone is still the final check.

Before merging a mobile UI change:

- [ ] Light and dark.
- [ ] Top: scroll Shop, Globe and Chat and check the status bar / Dynamic Island fade stays clean.
- [ ] Bottom: fixed banners, toasts and bars clear the dock and the home indicator.
- [ ] Globe post reply bar: centered at rest, and 8px above the keyboard while typing.
- [ ] Chat with keyboard: open a chat, reply, use a prefix, scroll, and check there is no solid band behind the reply line,
      prefix pill and composer pill.
- [ ] Exit a chat with history while the keyboard is up: the inbox appears with no blank flash.
- [ ] Globe post thread: rubber-band at the top and bottom doesn't drag the dock or reply bar.
- [ ] Chats tab: the Globe tile shows the moving globe from the first paint, including on return to Chats.
- [ ] Scroll performance: no stutter on frosted card lists, no endless rAF loops.
- [ ] After `npm run build`, check the built `css/` output for your selectors (section 2).
- [ ] `npm run check` and `npm run verify` pass; pins and `SW_VERSION` bumped for code changes.
