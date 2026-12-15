# Molded Power icons

The badge SVGs are sized at 128 × 128 with the orientation, molded rim, face and glyph inside the viewBox. Keep the transparent padding so the tilt will not clip at profile or checkout-chip sizes. They are separate from the original avatar effects, gem effects and account badges.

The Chanel symbol follows the existing double-C geometry in `tools/build-chanel-hats.py`. The LV shape is from the [LV Monogram vector by Moonrivers on Wikimedia Commons](https://commons.wikimedia.org/wiki/File:LV_Monogram.svg), based on the Louis Vuitton website icon. The same geometry is used at lower opacity for the background. The marks identify the corresponding Hat styles.

For artwork changes, increment the asset query version in `src/js/power-icons.js`, rebuild, and bump the helper and service-worker versions.
