# Private chat beta

Adapted from the OpenMLS browser and transport experiments in misery-worker PR 204. The standalone page was retired after #926. The local browser harness preserves the test UI for Chat integration. The relay uses a dedicated PRIVATE_BETA D1 binding initialized using schema.sql. Keep previews isolated from production data. To disable the relay remove the binding and redeploy. No existing DM data is migrated.

Build from this directory using the pinned Rust toolchain and wasm-bindgen-cli 0.2.126.

    cargo build --locked --release --target wasm32-unknown-unknown
    wasm-bindgen --target web --out-dir ../../vendor/private-v1 --no-typescript target/wasm32-unknown-unknown/release/mp_openmls_fixture.wasm

Version the vendor path on subsequent releases because static assets may be cached. From the repository root run node tools/test-private-beta.cjs with miniflare, esbuild, Playwright and its Chromium and WebKit browsers installed. The test substitutes synthetic accounts.

One browser per participant. Compare the entire code independently. Browser storage, delivered site JavaScript and the origin are trusted. No post-quantum handshake, independent audit, device recovery or automatic local history deletion. The service sees room membership and traffic metadata. Expiry blocks access after seven days. Cleanup occurs opportunistically when rooms are listed.

## In-chat preview

The lock in the DM info pill opens a separate encrypted text history and composer in Chat. Turning it off returns to the ordinary DM; it does not reclassify existing messages. The verified browser shows an “Encrypted” marker only for successfully decrypted MLS history. The sender must independently compare and enter the other person's complete device code. If a secure send is unavailable, the composer never hands it to the ordinary DM path.

Enable the in-chat preview only in a Pages preview environment by setting `MP_PRIVATE_CHAT_PREVIEW=1` and binding an **isolated** `PRIVATE_BETA` already initialized with `schema.sql`. Do not copy the production beta database to preview. The standalone `/private` route remains retired. The embedded page limits WebAssembly evaluation to its own scoped policy; the rest of the app does not get that permission.

Run the scoped tests with `node --test tools/test-private-chat-mode.cjs` and `node tools/test-private-chat-inline.cjs`. The latter uses Miniflare with isolated D1, esbuild, and Chromium by default or WebKit with `MP_ENGINE=webkit`. It tests synthetic identities, wrong code handling, ciphertext-only delivery, local history reopening, and fails closed for groups.

### Group beta gate

The current relay authorizes two pinned identities and a fixed generation; the in-chat toggle intentionally cannot enable it for a group. A group implementation needs a thread-bound verified device roster; an atomic membership-change barrier; server-side rejection of stale roster/generation sends; authenticated welcome delivery and cutover acknowledgements for remaining devices; and tests that a removed member cannot decrypt later messages, that interruption never unfreezes a pending change, and that no plaintext fallback exists. Keep production off until the browser/device round-trip and security review are complete. This preview does not add a group encryption protocol or change any regular message storage.
