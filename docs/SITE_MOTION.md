# Motion preview
This branch adds Motion as a pinned **build-only** dependency. `tools/site-motion-bundle.mjs` generates three spring easing profiles through Motion's official CSS API. A small first-party script provides those curves to CSS and to existing Web Animations. The browser does not download the Motion library or schedule a second animation loop.

- **Settle:** dock, menus, sheets and general feedback.
- **Glide:** swipes, DM-to-pill morph and Shop open/return transitions.
- **Pop:** purposeful feedback on compact controls.
- Existing durations, keyframes, element identities, interruption cleanup and reduced-motion guards are kept. Drag offsets remain direct; easing applies upon release, not while following a finger.
- Browsers without CSS `linear()` keep existing curves. Add `?legacy-motion=1` before the hash to compare the same preview using legacy curves.
- Continuous and media-driven effects (rain, live waveform, 3D rendering, progress), independent fades and specifically authored choreographies are not replaced. Their timing is functional or brand-approved and does not need another runtime.

Preview only. Test the QA matrix on iPhone Safari and standalone before approving production. No changes to APIs, private data, payment flows, or Worker code are part of this release.
