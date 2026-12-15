# Smooth menu reskin

The goal is a consistent set of menus across Misère, not a replacement for the
site's identity. Keep the eyes, Space Age artwork, OS-rounded type, Jiggicons,
nav geometry, rain, chat bubbles, Globe waveform and online/unread indicators.
This is a frontend-only change; no Worker, auth, message or payment logic changes.

| Surface | Treatment | Keep |
| --- | --- | --- |
| Dock, profile, notifications, online, settings and sheets | Shared frost and inset icons; status rows use focus/press states | Existing anchor morph, sizing and sheet controls |
| Globe post actions and chat attachment/context menus | Matching icon tiles, corner rhythm and fast, origin-anchored entrance | Actions, focus/dismissal, read state, recipient rules |
| Globe directory | Same frost, softer result bubbles and quick top-origin opening | Trending, result filters, safe-area and internal scrolling |
| Avatar hold, reactions and mention suggestions | Compact aligned rows and common selection states | Hold behavior, semantic colors and reaction picker shape |
| New DM and expanded group controls | Shared frost and inset member/notification controls | Group form, mute, add/remove and call controls |
| Misery FM | Shared dock shell and compact floating panel surface | Queue, station, transport, studio and Jiggicons |
| Shop and Cart purchase UI | Shared dock shell, fallback panel material and inset details | Product layouts, images, cart and checkout behavior |

Motion references: [SmoothUI Morph Surface](https://smoothui.dev/docs/components/morph-surface)
and [Rich Popover](https://smoothui.dev/docs/components/rich-popover).
Use these as visual references; the shipped CSS/JS does not depend on a hosted
library, React, an API, or new animation runtime. Thin shared token layer, no new
blurred overlay over the reaction picker, and no motion required for access.

Verify with the real site shell and mocked records: avatar long-press and
dismissal, Globe post actions and search, group settings, FM tabs and close,
and purchase flow. Check a small viewport, both color schemes, keyboard focus,
and reduced motion before making an appearance claim.
