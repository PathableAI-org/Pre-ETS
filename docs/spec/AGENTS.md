# Technical specification guidance

This folder holds specs of the system's desired technical behavior. [README](README.md) says what a spec is, shows the
example and lists the checks.

- Before writing, changing, reviewing or checking a spec here, load the `formal-specs` plugin skills
  (`formal-specs:spec-writing`, `formal-specs:spec-check`, `formal-specs:alloy-lang`) and, for Quint syntax,
  `quint-llm-kit:quint-lang`. The repository's choices (spec root, claim IDs, tools, check command) are in
  [`.agents/planning.md`](../../.agents/planning.md#specs).
- A spec describes the desired state, not the current code. Never change a spec to match the code; change the code, or
  ask a person to change the plan.
- A spec that fails to check, or an invariant or assertion a check breaks, is a planning gap. Never weaken the spec or
  the check to make it pass.
- This folder is the pnpm workspace `@pathableai/pre-ets-spec`. Run `pnpm --filter @pathableai/pre-ets-spec check` and
  `pnpm spell:spec` before committing a spec change.
