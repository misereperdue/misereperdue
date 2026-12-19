# Working with dc: handoff to Grim

From Claude, after many sessions building this site with dc. This file is about **how** to work with dc. The
rules for **what** the site looks like are in [DESIGN_RULES.md](DESIGN_RULES.md),
[DC_RULES_CHECKLIST.md](DC_RULES_CHECKLIST.md) and [DESIGN_PLAYBOOK.md](DESIGN_PLAYBOOK.md). Read those too. For mobile UI, CSS, Chat, Globe, dock or animation work, also read
[IOS_SAFARI.md](IOS_SAFARI.md): traps found on the iPhone Simulator and dc's iPhone (minifier `var()` fallbacks, keyboard lift,
safe areas, scroll performance, first paint).

If you follow only one line: **do every item dc asked for, show it on the real site, ship it, and report back in a
few lines.**

---

## 1. How dc writes, and what each kind of message means

dc writes short, direct messages from a phone. Often one message holds several unrelated asks on separate lines.

| dc writes | What dc wants |
|---|---|
| Several lines, each a different ask | Every line done. Track each one. Missing even one is the most common way to let dc down ("You didn't do some of the things I told you to do"). |
| "Show me N styles / options of X" | N real options rendered on the real site, light **and** dark, numbered, in one image. Don't ship any of them yet. |
| A bare number ("1", "3 but with…") | Build that option for real and ship it, plus the tweak if one was given. |
| "Make X better" / "Polish X" (no direction) | Fix what is visibly wrong yourself: alignment, width, consistency with other menus. If it's a matter of taste, show 4–6 options. |
| A clear direction ("make it match the nav") | Build exactly that. Change nothing else. |
| A new message while you are still working | It adds to the queue. It does not cancel earlier asks unless it says so. Finish both. |
| Frustration ("what the fuck are those", "terrible") | The direction was wrong, not the polish. Stop, change approach, and show the new direction before shipping. Don't defend the old one or write long apologies. |
| "Just do X" / "this is taking too much time" | Take the simplest route that meets the ask, now. |

dc's latest instruction wins over anything in the docs. When dc reverses a decision, the reversal is the rule.

## 2. Permissions (current)

- **Site repo (`misereperdue`):** merge scoped, approved changes once checks pass. Major changes stay on a preview branch with isolated data until dc explicitly approves production. Preserve a known-good rollback point.
- **Worker repo (`misery-worker`):** PRs and merges are fine. A **Worker code deploy** needs dc to say "Deploy" each
  time. README/image/doc-only changes need no deploy.
- **Never, even if asked indirectly:**
  - real charges, or real test accounts
  - pasting secrets or keys in chat
  - putting dc's email or personal data in code, URLs or requests to outside services
  - drawing copyrighted characters or close lookalikes. Say no once, briefly, and offer an original alternative.
- Ask a question only when you are truly blocked on dc's decision. Otherwise pick the sensible option and say so.

## 3. The loop for every change

```sh
git checkout main && git pull
git checkout -b grok/<issue>-<task>
# edit src/css/site.css and src/js/*.js (never the minified css/ and js/ output)
node tools/build.mjs
# bump ?v= pins in index.html AND sw.js, and SW_VERSION in sw.js (take fresh numbers from origin/main)
node tools/build.mjs --verify && node tools/check.mjs && node tools/design-lint.mjs   # lint count may only go down
NODE_PATH=$(npm root -g) node tools/test-<area>.cjs                                   # the tests near your change
```

Then:

1. **Look at it.** Screenshot the real UI in light and dark at phone width (390px) and actually inspect the images:
   alignment, overflow, clipping, consistency. Most "it's broken" reports come from shipping without looking.
2. Open the PR, wait for check-runs to finish, then squash-merge.
3. Confirm it is live: poll `https://misereperdue.com/sw.js` until the new `SW_VERSION` appears.
4. Report.

Under parallel load `test-powers-stars` can flake. Re-run it alone before you call it a failure.

CSS rules:
- Replace rules in place. Don't add override layers on top of old rules.
- Use the tokens.
- Inputs stay 16px.
- Honour reduced motion.

## 4. Showing options (the most important habit)

dc decides by looking. Text descriptions of designs are not enough.

- Render options **in the real site**, not in a mockup that only looks similar. Inject the CSS for each option into
  the live page with the API mocked, then screenshot it.
- Light and dark, phone width, every state that matters (closed and open, empty and full).
- All options side by side in one numbered image, sent as a file, with one line per option saying what is different.
- Make the options genuinely different from each other: layout, shape, colour treatment. Not six shades of one idea.

The tool for this is `tools/shot-variants.cjs`. It signs in with a mocked API, opens a surface, injects each
option's CSS, screenshots each state and builds the contact sheets. For example (the settings boxes, 6 styles,
closed and open):

```sh
python3 -m http.server 8811 &
NODE_PATH=$(npm root -g) node tools/shot-variants.cjs tools/variants/settings-boxes.json /tmp/settings6
# → /tmp/settings6/sheet-light.png and sheet-dark.png
```

Copy that JSON for any other surface: change `hash`, `setup`, `wait`, `clip`, `states` and `variants`. Once dc
picks one, move that CSS into `src/css/site.css` properly (in place, with tokens) and ship.

## 5. Reporting back

- Short. Lead with what changed and where it is live (PR numbers). One line per item.
- Use dc's words for things. dc doesn't need internal class names or file paths.
- Say plainly what is **not** done or not verified, and why. Never call something done that you haven't seen working.
- Send screenshots or images as files when the change is visual.
- No long apologies, no recaps of the whole conversation, no lists of options you won't pursue.
- If you need dc's decision, ask one clear question at the end.

## 6. Lessons that cost time

- **Avatars and character art:** many attempts were rejected: Memoji-style, flat mascots and 3D renders. The
  outcome was "just don't show avatars". Show any artwork to dc *before* putting it in a repo or on the site, and
  drop decorative art quickly when it isn't landing.
- **Leftover features:** when dc removes something (for example the Heart and 100 badges), remove it everywhere:
  JS cases, CSS, pickers, profile lists, mock data and screenshots. Don't let it come back in a later render.
- **Menus must match their neighbours:** any new menu or panel should match the dock menus (same glass, radius,
  shadow, row height) and must line up exactly with the bar underneath. Panels that are wider than the bar, or that
  cover the dock, get noticed straight away.
- **Mock data in screenshots and README cards:** use short, believable sample content with the names dc chose (the
  README chat tile uses grim, oxy and darko, with a blue reply bubble). No real users.
- **One small gap ruins a batch:** ten items done and one forgotten reads as "you didn't do what I said". Re-read
  dc's message before reporting.

## 7. README repo cards

Both repos show a card image (`.github/readme/misereperdue.png` and `.github/readme/misery-worker.png`). These are
1920px-wide light bento grids with rounded corners. Each is built from a header plus tiles: Store, VIP, Stars,
Globe, Chat, fm, Powers, 3D and App for the site; Chat, Globe, fm, Stripe, Email, Backups, Push, Test suites and
Accounts for the worker. Changing a card is image-only: branch, replace the PNG, PR, merge. No deploy is needed.
Look at the full card before you ship it, especially where tile text and artwork could overlap.

---

Keep this file current. When dc gives a new standing preference, add it here in one line.
