# Features
| Area | What users can do | Preserve when changing it |
| --- | --- | --- |
| Shop | Browse products and renders, use the cart and checkout, buy Stars or manage VIP | Prices, cart state, valid checkout, entitlements |
| Globe | Browse/search posts, use feed tabs, reply and mention people | Public visibility, existing content, swipe and scroll behavior |
| Chats | Use the public Globe room, solo DMs and group DMs; send supported media; copy text and reply | Membership, delivery, read/unread state, keyboard, scroll position |
| Profiles and settings | Manage profile, powers/charms, account and notifications | Identity, preferences and accessibility |
| Misère FM | Tune in to the station and use player controls | Playback and its isolation from other UI |
| Owner dashboard | Review site activity and manage owner-only controls | Access boundaries and data integrity |

Do not reintroduce voice calling, voice transcription, or icon sounds without approval. Verify precise feature behavior in the relevant repo and update this inventory when it changes.

The Shop VIP pass uses a solid landscape model. Signed-in identity and the ID-derived decorative barcode render locally; active subscriptions show the verified paid-through date on the back. Guest images and share metadata always show sample ID #248, never account data.

### Checkout previews

The VIP pass, Stars pack, and V_V Mask use compact instances of their Shop 3D models in the order summary. Checkout thumbnails rotate automatically when visible (still under Reduce Motion), never capture gestures, and use transparent fallback artwork only when a model cannot render. Delivery edits and the shipping choice stay in the same card.

Globe’s post and reply composers share the custom emoji catalog and Recents with Chats. The toolbar face frowns at rest and cries when the picker opens. A short trail of tears falls, with a static crying face under Reduce Motion. Globe no longer shows separate mention/tag buttons or composer suggestions; typed mentions and tags still publish normally.

Chat drafts preview photos and videos in a bottom-left stack above the composer. Each keeps its original proportions. Swipe or use the arrow keys to browse; the small × removes just the active attachment. Drafts and the selected attachment follow their conversation.

Globe posts and replies both have media, custom emoji, and GIF controls. Music is post-only. New polls are no longer offered in the composer, but previously published polls remain available.

### Custom emoji pack

Chat and both Globe composers offer 194 selectable custom emoji, grouped by type within the existing tabs. Emoji IDs and font slots are stable: the 33 Division cruiser keeps its existing slot, and retired emoji can still render in message history but are not offered in categories or Recents.

The signed-in Chats inbox heading uses the approved dot-matrix lettering: white in dark mode and navy in light mode. It gently pulses only while visible, stays still with Reduce Motion, and falls back to text if the artwork cannot load.

Hold a chat text bubble and tap **Copy** beside it. Swiping a bubble still opens Reply and Delete where available. Disappearing messages do not offer Copy.

### Globe reply sign-in

Guests can read a public post and tap its reply bar to open the existing Chat sign-in controls within the nav sheet. After authenticating they remain in the same thread, with no automatic keyboard focus or reply submission. The main Globe feed still has its original join prompt. Shop and visitor visibility rules are unchanged.

### Shop · Get the App
On iPhone Safari, Get the App opens the three illustrated install steps in the Shop. Swipe the artwork or tap the dots to change steps; tap the header to close. The guide stays hidden in the installed web app, and other browsers keep their native install prompt or existing fallback.
