# Misery iOS 27 Safari QA

- Run the public page smoke in Mobile Safari on Apple Simulator; capture model, runtime and screenshot. This does not use a real account.
- Load the same web app code from the candidate checkout, with all chat/DM data synthetic and all outbound API traffic blocked. Do not write account data, post real messages, or test payment.
- For short DM (6), long DM (140), group (90), in light and dark: open at newest row, tap composer, wait for the iOS keyboard and stable visual viewport, inspect and capture the composer, both scroll directions for substantial transcripts, then dismiss and return to inbox.
- Expand native interaction coverage after first runner result: iOS touch scroll and swipe-back; pressed Back vs swipe, mid-transition captures, launch and warm-reopen, scroll anchoring and arrivals, multiline draft and picker while keyboard is open.
- Separately exercise Globe Chat, Grim, Globe post/back, home-screen install/launch, Shop switching and light/dark rotation. Do not mark these covered by the initial matrix.
- Run the visibility-resume candidate against the foreground viewport regression separately from ordinary keyboard behavior. A synthetic viewport result is not evidence of the iOS screenshot gesture.
- Simulator verifies rendering, keyboard, and interaction geometry, not physical frame pacing, heat, battery, or older-device performance.
