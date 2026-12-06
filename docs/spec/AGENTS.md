# Technical specification guidance

This folder holds Quint models of the system's desired technical behavior. [README](README.md) says why it exists and
how it differs from [`docs/requirements`](../requirements/README.md).

- Before writing, changing, reviewing or checking a model here, load the `quint-planning` skill. It owns the layout,
  traceability, names, roles and tooling, and says where the upstream Quint skills are wrong for this repository.
- A model describes the desired state, not the current code. Never change a model to match the code; change the code,
  or ask a person to change the plan.
- A model that fails to typecheck, or an invariant a run breaks, is a planning gap: handle it as the skill's Gaps
  section sets, and never weaken the model or the invariant to make the check pass.
- This folder is the pnpm workspace `@pathableai/pre-ets-spec`. Run `pnpm --filter @pathableai/pre-ets-spec check`
  before committing a model change.
- A component folder may hold a `README.md` for people. Agents do not read it unless a person asks.
