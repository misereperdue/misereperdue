# Architecture
- **Website:** Static HTML, CSS and JavaScript on Cloudflare Pages. Edit readable sources in `src/`, rebuild production artifacts in `css/` and `js/`, and update matching cache pins. The service worker manages the static shell; do not cache authenticated API responses.
- **API:** The separate `misereperdue/misery-worker` repository deploys the `misery-chat` Worker. The `ChatRoom` Durable Object uses SQLite. Keep HTTP and WebSocket contracts compatible across independent site and Worker releases.
- **Shop and entitlements:** Stripe checkout is backed by the Worker. Authentication, payment processing, Stars balances, VIP membership and user data are protected across both repositories. Use isolated fixtures and avoid production data mutation while verifying design.
- **Working method:** Inspect the existing implementation first. Prefer shared components and tokens, use official API documentation, and justify any new dependency. Coordinate overlapping files, contracts and releases with GitHub issues and PRs.
- **Release boundary:** Main auto-publishes the site. Major changes require a preview branch and explicit production approval. Keep the previous known-good revision/deployment. Worker deploys require a separate approval each time.

See [Site guide](docs/SITE_GUIDE.md) and [testing](TESTING.md).

### Shop installation entry point
`src/js/shop.js` mounts the iPhone Safari guide inside the Shop grid; `src/css/shop-install-guide.css` and `img/ios-install/` contain its isolated presentation. The guide hands its horizontal gestures to local pagination without changing global navigation. It adds no API calls and does not replace the existing native installation event flow.

### Chat preview (#1220)
On phone and touch layouts the conversation owns one scrollable message list. Use MPChat.scrollRoot(), transcriptVisibility() and scrollToLatest() for reading, anchoring and navigation. The inbox still scrolls the document. Keyboard tracking temporarily controls list geometry. It does not reparent messages. The inbox reconciles pinned and regular rows by thread ID. The composer owns observer cleanup. No Worker schema, transport or storage change.
