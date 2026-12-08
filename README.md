[![Misère Perdue](.github/readme/misereperdue.png)](https://misereperdue.com)

The website for [misereperdue.com](https://misereperdue.com): the Misère Perdue store and its community in one Home Screen web app. It sells the Enraged Beanie and V_V Mask with Stripe checkout. Members get live chat, the Globe feed, misery fm, powers, Stars and VIP, in light and dark themes. It's hand-written HTML, CSS and JavaScript with no framework, served by Cloudflare Pages. The API is a private Cloudflare Worker.

```sh
python3 -m http.server 8811   # then open http://localhost:8811
npm run build && npm run check
```

Every push to `main` goes live. Readable sources live in `src/`, with minified output in `js/` and `css/`.

<p align="center"><sub><a href="docs/SITE_GUIDE.md">Developer guide</a> · <a href="docs/THIRD_PARTY.md">Credits</a></sub></p>
