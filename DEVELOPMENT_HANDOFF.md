# Shared development handoff

Established 2026-11-09. **Task assignment is flexible or random**, not based on website area. Both Grok Bot and Codex may work on any subsystem.

## Live work tracker
Use open GitHub issues and PRs as the source of truth for agent ownership, progress, file scope, and overlap. No tasks are assigned by this document.

## Required task handoff (issue/PR)
- Task and issue:
- Agent: Grok Bot / Codex
- Repo, branch, latest commit:
- Planned/modified files:
- Completed:
- Remaining:
- Tests performed:
- Conflicts/dependencies:
- Exact next action:
- Deployment implications:

## Repositories
- misereperdue/misereperdue — website
- misereperdue/misery-worker — Cloudflare Worker

Approved, scoped Site PRs merge after checks. Major changes stay on a preview branch until dc explicitly approves production; Worker code deploys need dc's explicit approval each time (see docs/WORKING_WITH_DC.md). Coordinate API changes across repositories. See AGENTS.md.
