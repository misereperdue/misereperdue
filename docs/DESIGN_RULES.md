# Misère Perdue design rules (v2)

The strict rulebook for the redesign (dc, Dec 2026: "follow a set of design rules because I want the website to be
perfect"). Every value on the site comes from this file. If something you need is not here, it is not allowed yet:
add it here first (with dc's OK), then use it. [DESIGN_GUIDE.md](DESIGN_GUIDE.md) still describes components and
history; where its numbers differ, this file wins.

The four problems these rules exist to fix (dc):
1. Pages look inconsistent with each other.
2. Spacing and alignment are off.
3. Too many different button and pill styles.
4. Animations feel janky.

Enforcement: `node tools/design-lint.mjs` lists every raw value in `src/css/site.css` that is not a token. The count
only goes down.

---

## 1. What dc has said (the rules come from these)

- Phone app first: the iPhone home-screen app, light and dark. Thumb reach, notch, home indicator, keyboard.
- Fonts: **only SF (Apple system) and the monospace style**. Nothing else, anywhere.
- Calm, glassy, minimal: navy `#0a1230` and ice `#a9d7f5`. No rainbow, no gimmicks, no pulsing, no sheen.
- Pills look like the nav pills (his reference: soft raised pill, hairline rim, gentle shadow). No Liquid Glass lens.
- Dividers are the **dotted line** from the profile sheet, fading at both ends. No solid hairlines.
- Menus from the nav morph out of the nav (`MPProfiles.openSheet`). Nothing fades or scales in on its own.
- No dimming of the page behind small surfaces (the small profile view). The tapped thing moves into place instead.
- Toasts: as thin as the nav, the nav's width, just above it, an info bubble on the left, pop in, fade out.
- Small controls next to round buttons match them (Settings / Share pills match Back and X).
- Usernames lowercase; "misery fm" lowercase; page titles `Misère Perdue · <page>`; quiet, short labels.
- Threads is the reference for social layout; Apple for motion and controls.

## 2. Tokens

### Spacing (the only allowed values)

| Token | px | Use |
|---|---|---|
| `--s-1` | 4 | icon to label inside a control, tight stacks |
| `--s-2` | 8 | gaps between controls, chip rows |
| `--s-3` | 12 | list row padding (vertical), gaps inside cards |
| `--s-4` | 16 | **page side gutter**, card padding, row padding (horizontal) |
| `--s-5` | 24 | between sections |
| `--s-6` | 32 | big separations, empty states |

`0` and `2px` (optical nudges only, documented in a comment) are the only other values. No 5, 6, 7, 9, 10, 14, 18 ...

### Layout

- Page: side gutter `--s-4` (16px) on every page, left edges line up. Top of content `--page-top`
  (`safe-area-inset-top + 14px`, the existing value). Bottom room `--mpd-clear` (unchanged).
- Content width: `--page-max: 560px`, centred.
- Sections are separated by `--s-5`. Inside a section, items by `--s-3`.
- Everything aligns to the gutter or to the avatar column (feeds: 38px avatar + 12px gap).

### Radius

| Token | px | Use |
|---|---|---|
| `--r-1` | 8 | small thumbs, tiny tags |
| `--r-2` | 12 | photos, fields, square chips |
| `--r-3` | 16 | cards inside cards, embeds, bubbles |
| `--r-4` | 22 | cards, composer boxes, toasts |
| `--r-5` | 28 | open sheets |
| `--r-pill` | 999px | pills, buttons |
| `50%` | circle | avatars, round icon buttons |

### Type

Families: `--font` (`-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", system-ui, sans-serif`)
and `--font-mono` (`ui-monospace, "SF Mono", SFMono-Regular, Menlo, monospace`). Nothing else. The one exception is dc's
"Misery Stitch" product description (`.pdesc`, sewn running-stitch lettering): it is brand art, not UI text.

| Token | px / line-height | Weight | Use |
|---|---|---|---|
| `--t-micro` | 9 | 600 | only counters inside small chips (bag count, badges) |
| `--t-caption` | 11 / 1.3 | 500 | mono meta (times, labels in caps) |
| `--t-small` | 13 / 1.35 | 400–600 | secondary text, counts, chips |
| `--t-body` | 15 / 1.45 | 400 | body, posts, chat |
| `--t-input` | 16 / 1.4 | 400 | every input (iOS zoom rule); chat composer 17 |
| `--t-headline` | 17 / 1.3 | 600 | row titles, sheet titles, names in headers |
| `--t-title` | 22 / 1.15 | 700 | page titles |
| `--t-display` | 28 / 1.1 | 700 | big numbers, hero |

Weights: **400, 500, 600, 700** only. Letter-spacing: `-.01em` on 15px and up, `0` below; caps labels `.06em`.

### Colour

Existing tokens stay (`--bg`, `--ink`, `--muted`, `--accent`, `--fill`, `--stroke`, glass). Add:

| Token | Light | Dark | Use |
|---|---|---|---|
| `--danger` | `#e5484d` | `#ff5a5f` | the only red (destructive text, armed confirm) |
| `--gold` | `#f5bf45` | `#f5bf45` | Stars and VIP only |
| `--line` | ink 11% | ink 11% | faint outlines (pills at rest, inputs) |
| `--dot` | ink 34% | ink 34% | the dotted divider |

Status colours (online, idle, dnd, invisible) stay as they are. Raw colours are allowed only in artwork (hats, badges,
product art, brand logos).

### Elevation

| Token | Use |
|---|---|
| `--e-1` | raised pill (selected tab, segmented control): the nav pill recipe |
| `--e-2` | floating (toasts, menus, the dock) |
| `--e-3` | sheets |

### Motion (three timings, two curves)

| Token | Value | Use |
|---|---|---|
| `--ease` | `cubic-bezier(.32,.72,0,1)` | everything that moves or morphs |
| `--spring` | `cubic-bezier(.3,1.25,.4,1)` | the selected pill sliding, small pops |
| `--d-fast` | 150ms | press feedback, colour changes |
| `--d-base` | 250ms | fades, small reveals |
| `--d-move` | 420ms | movement, morphs, sheets (sheets keep 460 open / 380 close) |

The nav's own travel (`--nv-spring`, .34–.56s, tuned with dc) keeps its timings. Long ambient loops (rain, shimmer)
are not transitions and are left as they are.

Only `transform`, `opacity` and colours animate. Never `filter`, `backdrop-filter`, `width/height/top/bottom` in CSS
transitions (the sheet height morph and keyboard bar are the documented exceptions, done in JS). Press feedback is
`scale(.96)` over `--d-fast`. `prefers-reduced-motion`: movement off, fades stay short.

## 3. Components (the only ones)

Every control on the site is one of these. A new look means changing the component, never a one-off.

| Component | Class | Sizes | Look |
|---|---|---|---|
| Primary button | `.ui-btn.is-primary` | 44 / 36 / 30 tall | filled `--ink`, text `--bg`, `--r-pill` |
| Secondary button | `.ui-btn` | 44 / 36 / 30 | `--fill`, text `--ink`, no border |
| Destructive | `.ui-btn.is-danger` | same | secondary with `--danger` text; armed (`mpTwoTap`) fills `--danger` |
| Icon button | `.ui-icon` | 34 (default) / 44 | round, `--fill`, 18px icon (the sheets' Back and X) |
| Pill (segment / tab) | `.ui-seg` + `.ui-seg-ink` | 36 | outlined `--line` at rest; the selected one is the raised `--e-1` pill that slides (`--spring`) |
| Chip | `.ui-chip` | 28 | outlined `--line`, `--t-small` 600 (tags, filters) |
| Field | `.ui-field` | 44 | `--fill`, `--r-2`, `--t-input` |
| Card | `.ui-card` | – | `--fill` tint + `--line` inset, `--r-4`, padding `--s-4` |
| List row | `.ui-row` | min 44 | padding `--s-3 --s-4`, dotted divider between rows |
| Divider | `.ui-div` / `--div` | 2px | dotted, fading both ends (only divider) |
| Sheet | `MPProfiles.openSheet` | – | `--r-5`, head = icon button · title · icon button |
| Toast | `mpHide.toast` | 44 | nav width, `--e-2`, info bubble |
| Menu | `.fd-menu` pattern | rows 44 | `--e-2`, `--r-4`, rows with 19px icons |

Icons: 24×24, stroke 1.8, round caps and joins, `currentColor` (Hugeicons style). Tap targets 44px (dock circles
stay as they are).

## 4. Page template

Every page:
1. Top: `--page-top`, then the page's segmented control or title (`--t-title`) at the gutter.
2. Sections separated by `--s-5`; cards `--r-4`; rows with dotted dividers.
3. Bottom: `--mpd-clear` so the last item clears the nav.
4. Light and dark both designed. Checked at 390px width in the home-screen app.

## 5. Never

Everything in DESIGN_GUIDE §10, plus: a value not in this file; a new font family; a solid divider; a button that is
not one of the components; an animation not using the motion tokens; dimming behind a small surface.
