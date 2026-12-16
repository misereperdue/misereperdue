# Private chat beta

Adapted from the OpenMLS browser and transport experiments in misery-worker PR 204. The standalone page was retired after #926. The local browser harness preserves the test UI for Chat integration. The relay uses a dedicated PRIVATE_BETA D1 binding initialized using schema.sql. Keep previews isolated from production data. To disable the relay remove the binding and redeploy. No existing DM data is migrated.

Build from this directory using the pinned Rust toolchain and wasm-bindgen-cli 0.2.126.

    cargo build --locked --release --target wasm32-unknown-unknown
    wasm-bindgen --target web --out-dir ../../vendor/private-v1 --no-typescript target/wasm32-unknown-unknown/release/mp_openmls_fixture.wasm

Version the vendor path on subsequent releases because static assets may be cached. From the repository root run node tools/test-private-beta.cjs with miniflare, esbuild, Playwright and its Chromium and WebKit browsers installed. The test substitutes synthetic accounts.

One browser per participant. Compare the entire code independently. Browser storage, delivered site JavaScript and the origin are trusted. No post-quantum handshake, independent audit, device recovery or automatic local history deletion. The service sees room membership and traffic metadata. Expiry blocks access after seven days. Cleanup occurs opportunistically when rooms are listed.
