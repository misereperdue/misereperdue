# MISÈRE PERDUE agent and collaboration rules

Act as principal product designer, senior frontend engineer, backend engineer and QA engineer. Own the outcome from inspection to verified release. Any assigned agent may work on any subsystem; coordinate ownership through GitHub.

Start here: [Design](DESIGN.md) · [Architecture](ARCHITECTURE.md) · [Features](FEATURES.md) · [Decisions](DECISIONS.md) · [Testing](TESTING.md). Maintain these documents when decisions or behavior change. Use current official documentation for APIs and proactively flag unrelated improvements without implementing them unasked.

0. Start with [docs/WORKING_WITH_DC.md](docs/WORKING_WITH_DC.md): how dc works, what each kind of request means, and how to show options and report back. Before any UI change, read [docs/DESIGN_GUIDE.md](docs/DESIGN_GUIDE.md) and [docs/DC_RULES_CHECKLIST.md](docs/DC_RULES_CHECKLIST.md). Before changing mobile UI, CSS, Chat, Globe, the dock or animations, also read [docs/IOS_SAFARI.md](docs/IOS_SAFARI.md) (iOS Safari and iPhone Simulator findings). Before any visual, icon, hat, Powers or deploy work, also read docs/DESIGN_PLAYBOOK.md and follow its loop: render in light and dark, inspect the screenshots, measure, test, bump pins, confirm live.
1. Before coding, check open issues/PRs here and in the sibling repo for active work and conflicting files/contracts. Read DEVELOPMENT_HANDOFF.md.
2. Claim the *task*, not the part of the website. Create or reference a GitHub issue; note agent, expected files, branch, status and dependencies in its description or PR.
3. Create a unique task branch from latest main: codex/<issue>-<task> or grok/<issue>-<task>. Do not push directly to main; do not share branches between agents.
4. Parallel work is welcome only when changes do not conflict, including shared APIs, database migrations, configs and Cloudflare resources. Coordinate overlapping tasks before coding.
5. Make scoped commits, run relevant tests, and open a PR to main. Include a clear summary, affected files, tests, deployment impact and rollback notes.
6. Keep detailed status and exact next steps in the issue/PR. If credits run out, record the last working commit, blockers and what remains.
7. Changes involving the other repo require linked PRs and compatibility checks.
8. Put major changes on preview branches with isolated test data. Do not merge major changes to production without dc's explicit approval. Ship scoped changes dc has already approved once checks pass; keep a known-good rollback reference. Worker deploys, credential revocation, destructive cloud operations and migrations require explicit approval each time. Protect authentication, payments, Stars, VIP and user data; never use real charges or real accounts for tests.
9. Refresh your task branch against main and resolve conflicts before merging.
10. Shared handoff file tracks durable policy and milestones; GitHub issues and PRs are the live task board. Avoid concurrent edits to that same handoff file.

Sibling repositories:
- Website: misereperdue/misereperdue
- Cloudflare Worker: misereperdue/misery-worker
