# Private chat beta

Adapted from the OpenMLS browser and transport experiments in misery-worker PR 204. The standalone page was retired after #926. The local browser harness preserves the test UI for Chat integration. The relay uses a dedicated PRIVATE_BETA D1 binding initialized using schema.sql. Keep previews isolated from production data. To disable the relay remove the binding and redeploy. No existing DM data is migrated.

Build from this directory using the pinned Rust toolchain and wasm-bindgen-cli 0.2.126.

    cargo build --locked --release --target wasm32-unknown-unknown
    wasm-bindgen --target web --out-dir ../../vendor/private-v1 --no-typescript target/wasm32-unknown-unknown/release/mp_openmls_fixture.wasm

Version the vendor path on subsequent releases because static assets may be cached. From the repository root run node tools/test-private-beta.cjs with miniflare, esbuild, Playwright and its Chromium and WebKit browsers installed. The test substitutes synthetic accounts.

One browser per participant. Compare the entire code independently. Browser storage, delivered site JavaScript and the origin are trusted. No post-quantum handshake, independent audit, device recovery or automatic local history deletion. The service sees room membership and traffic metadata. Expiry blocks access after seven days. Cleanup occurs opportunistically when rooms are listed.

## In-chat preview

The lock beside the Chats inbox title selects encrypted mode for direct and group DMs before opening them. Globe is unchanged. Turning it on opens a separate encrypted text history and composer in each DM. Turning it off returns to the ordinary DM; it does not reclassify existing messages. The verified browser shows an “Encrypted” marker only for successfully decrypted MLS history. For a direct DM without an accepted invitation, Invite user and Accept invite are actions on its Chats row. The conversation opens only after the other device accepts. The sender must still independently compare and enter the other person's complete device code. If a secure send is unavailable, the composer never hands it to the ordinary DM path.

Enable the in-chat preview only in a Pages preview environment by setting `MP_PRIVATE_CHAT_PREVIEW=1` and binding an **isolated** `PRIVATE_BETA` already initialized with `schema.sql`. Do not copy the production beta database to preview. The standalone `/private` route remains retired. The embedded page limits WebAssembly evaluation to its own scoped policy; the rest of the app does not get that permission.

Run the scoped tests with `node --test tools/test-private-chat-mode.cjs` and `node tools/test-private-chat-inline.cjs`. The latter uses Miniflare with isolated D1, esbuild, and Chromium by default or WebKit with `MP_ENGINE=webkit`. It tests synthetic identities, wrong code handling, ciphertext-only delivery, local history reopening, and fails closed for groups.

### Group beta gate

The current relay authorizes two pinned identities and a fixed generation; the in-chat toggle intentionally cannot enable it for a group. A group implementation needs a thread-bound verified device roster; an atomic membership-change barrier; server-side rejection of stale roster/generation sends; authenticated welcome delivery and cutover acknowledgements for remaining devices; and tests that a removed member cannot decrypt later messages, that interruption never unfreezes a pending change, and that no plaintext fallback exists. Keep production off until the browser/device round-trip and security review are complete. This preview does not add a group encryption protocol or change any regular message storage.

Run `node tools/test-private-group-mls.cjs` with Playwright to exercise the vendored OpenMLS binary and a staging-only roster verifier against synthetic devices. Chromium and WebKit check exact independently pinned identity/key sets, rejection of a stale or substituted roster, group-ID binding, add/remove commits, no access to prior history for a joiner, and rejection of new ciphertext by a removed device. Neither the test nor the helper is loaded by the app.

The Worker fixture in [misery-worker #204](https://github.com/misereperdue/misery-worker/pull/204) keeps delivery frozen until every device in the new roster has signed a receipt tied to the same commit hash, roster, generation, and cursor. A receipt is a device assertion, not cryptographic proof it installed keys. The browser must validate the exact MLS roster and persist its new keys before signing. Acknowledgements do not grant membership. Duplicates do not count twice, and a restart does not unfreeze pending changes. The fixture uses pre-provisioned pins and a synthetic controller, not production membership or device enrollment.

Production must serialize group membership writes and encrypted sends for the same thread. Reading the current group from an external API and then writing to a separate database leaves a race. Bind the production membership revision, verified device roster, generation, and append in one authority; freeze sends before a member change becomes effective, then verify the roster locally before enabling the composer. Deliver and authenticate the Commit/Welcome for each device, including after an interrupted change. Test such a transition through the actual chat entry point and the real authenticated route before enabling it. Existing group history stays unchanged, no automatic plaintext fallback, and the encryption badge is only for locally verified and decrypted messages.

### In-app group test

Group mode is enabled only when `MP_PRIVATE_CHAT_PREVIEW=1`, `PRIVATE_BETA` is present, `MP_PRIVATE_GROUP_PREVIEW=1`, and `PRIVATE_GROUP_PREVIEW_WORKER` points to an **isolated** Worker with its own ChatRoom namespace. The Worker independently requires its preview flag and the original Pages request URL; the signed request is not rewritten to a production endpoint. Do not attach production storage.

To run the synthetic browser test, check out the Worker group draft next to this repo, then set `MP_GROUP_FIXTURE` to its `experiments/e2ee-transport` directory and `MP_GROUP_REAL_WORKER=1` when running `node tools/test-private-chat-inline.cjs`. The browser requests are intercepted locally and use the real Worker route, real bearer sessions with synthetic users, and Miniflare. No production calls. Set `MP_ENGINE=webkit` in a second run.

The phase-one preview is text-only with one browser per member. Membership changes invalidate the entire current revision and provision a fresh MLS group. Before publishing the new revision, the group owner distributes MLS Welcome/Commit packets and each device compares the full independently reconstructed roster code via a trusted channel, verifies the intended membership, persists its state locally, and signs its own readiness receipt. Verified prior history already stored on this browser is shown to current verified members only. The relay never fetches messages for an earlier group revision. New members do not get old encrypted messages, and ordinary DM history is not migrated. Keep the production flag off until the staged Worker is rebased and reviewed; validate actual iPhone Home Screen behavior, authenticated membership/rotation during concurrent activity, and storage/retention and rollback before exposing this feature to real accounts.

## Mixed DM preview

On a Pages preview, enable `MP_PRIVATE_MIXED_PREVIEW=1` with the existing private beta bindings and the additive `mixed-migration.sql` applied to isolated D1 (do not apply it twice to a fresh schema). Regular messages continue through the ordinary DM composer and API. Encrypted sends only leave the scoped iframe as MLS envelopes; the iframe supplies text-only, locally authenticated DOM bubbles marked **Encrypted** to the active timeline. These do not enter the ordinary message store, reply pipeline, or link enrichment. When encryption is off, the reader can render verified local history, but cannot compose or retry an encrypted send. The existing inbox switch remains the only explicit mode change. The composer itself indicates **Encrypted** when enabled.

A pending direct invitation is rendered from authenticated relay state as a separate ordinary-view card, not as an ordinary text message. Accepting from that card registers this browser but keeps the ordinary composer selected. Users still have to verify the full code before encrypted sending. New direct encrypted rows use server receipt time; older local rows lack trustworthy time metadata and cannot be ordered precisely before that change. Check the optional timestamp companion in the group Worker before release to interleave newly sent group messages. Use synthetic accounts for checks. Production needs the additive migration, the matching Worker version, and explicit `MP_PRIVATE_MIXED_BETA=1` on the apex. Clear the flag and restore the prior Pages deployment to roll back; the unused timestamp column is harmless.

The companion Worker change for group receipt times is [misery-worker #217](https://github.com/misereperdue/misery-worker/pull/217). To run the real-browser direct test, set `MP_MIXED_TRIAL=1` and run `node tools/test-private-chat-inline.cjs`. For groups add `MP_GROUP_FIXTURE` and `MP_GROUP_REAL_WORKER=1` pointing to the paired Worker checkout; use `MP_ENGINE=webkit` for the WebKit run.

### Durable direct invitations

Apply `invite-delivery.sql` before enabling `MP_PRIVATE_DURABLE_INVITES=1`. Use isolated preview data for end-to-end QA. The table is additive; clear the flag or roll back Pages without dropping the table. The invite's authenticated sender queues the normal DM using a stable idempotency key. The recipient can accept the same stored message; keys and codes are never included in it. Old invites without a queued delivery remain readable and are not bulk-sent. Ambiguous old deliveries look for the existing message without resending past the ordinary DM dedupe window.

Tests: `node tools/test-private-invite-delivery.cjs` (optional `MP_WORKER_ROOT` exercises the real ChatRoom); `MP_DURABLE_INVITES=1 MP_MIXED_TRIAL=1 node tools/test-private-chat-inline.cjs` for the normal-thread integration.

### Isolated automatic MLS preview

Production rollout is independently gated by MP_PRIVATE_GROUP_AUTO_BETA and MP_PRIVATE_DIRECT_AUTO_BETA. The automatic group branch uses durable browser-local MLS signing credentials per talk and trust-on-first-use (TOFU) pins for the authenticated directory. It validates the entire MLS roster, refuses changed pinned keys, and waits for an authenticated acknowledgment from every current member. Regular-mode recipients in the same open chat can prepare and receive; the ordinary composer and notifications do not see decrypted content. A missing device blocks encrypted sending. Account recovery, unopened/offline first contact, older manual-session rekeying, cross-device enrollment, and independent verification are not implemented.

For two-party testing, use an isolated Worker deployment allowing exact two-person direct membership through the existing group transport. `MP_PRIVATE_DIRECT_AUTO_PREVIEW=1` and `MP_PRIVATE_GROUP_AUTO_PREVIEW=1` are Pages preview-only flags; direct reuse also needs its matching isolated Worker preview flag. Production requires the explicit beta flags on both Pages and Worker, and the existing authenticated Worker binding. Existing ready legacy direct conversations keep their original renderer and data. Do not publish as independently verified encryption: TOFU depends on the initial authenticated directory even though later key changes are blocked.

Browser scenarios: `MP_DIRECT_AUTO_TRIAL=1 MP_MIXED_TRIAL=1 MP_GROUP_REAL_WORKER=1 MP_GROUP_FIXTURE=<isolated Worker experiments/e2ee-transport> node tools/test-private-chat-inline.cjs`. Group coverage additionally uses the automatic group scenario in the associated staged group harness.
