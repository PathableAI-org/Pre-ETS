# Code reviewer: Pre-ETS additions

Read with the `role-common` and `role-code-reviewer` skills and [`.agents/agent-rules.md`](../agent-rules.md), the rules
Pre-ETS reviewers share. These rules add to them and never loosen them.

## Input

One more request field:

- `task`: the absolute path to the task file in the lead's clone. It is the one file you read there. Use it only to
  judge `contract-drift`: the task's claims, plan-held items and acceptance criteria are the approved contract.

## Categories

One more category:

| Category           | What it looks for                                                                                                                                                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `module-ownership` | A module that imports another module's private child. A parent such as `lib/tenant.ts` owns its children under `lib/tenant/`; only it imports them, and siblings and external tests use its public entry. Fallow does not catch this. |

For `duplication`, search the changed file's workspace and the package it shares code with: `frontend-services` and the
Next app share cookie, cache-header and host handling.

For `complexity`, a module, provider or service contract with no current consumer is a finding: a future integration
or a synthetic test does not justify it.

## Work

- Use IDs `C-1`, `C-2` and so on.
- Never read Copilot's comments.
- Remove your worktree when you are done.
