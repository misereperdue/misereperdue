Official Apple Music “Made by Sound” launch animation, published 2026-10-21.
Source post: https://x.com/AppleMusic/status/2112922103855063545
Original video: https://video.twimg.com/amplify_video/2112913921422270464/vid/avc1/480x852/8be0cZj15VDhX7I7.mp4
The local MP4 is the final 1.8-second wordmark excerpt, cropped to its central
branding and resized for the chat card; no recreation or synthetic logo effect.
The WebP is the clean final wordmark at 3.8 seconds in the same film. Apple retains ownership of its marks.

The official-icon MP4 uses 0.3–1.7 seconds of the same film, cropped to its
400px central icon square and resized to 192px. Its poster is the 1.65s frame.

Picker refinement v2 retains the same 0.3–1.7s official film excerpt, using a
360px crop centered at (240,426) and 224px output. Start and final stills match
the film framing so playback and its resting state do not jump.

Loop v1 (picker footer): frames 0–22 of official-icon.mp4 (the glass icon before
it collapses), scaled to 112px, played forward then reversed without duplicate
end frames, H.264 → official-icon-loop.mp4. official-icon-still.webp is frame 8
at 112px. All films are luma-keyed to alpha in a canvas at runtime (chat.js).

wordmark-mask.png: official-wordmark.webp luma-keyed to alpha, cropped to the
mark and scaled to 48px high; used as a CSS mask for the subtle logo on Globe
music embeds.
