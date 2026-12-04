# Technical specification guidance

This folder holds Quint models of the system's desired technical behavior. [README](README.md) says why it exists and
how it differs from [`docs/requirements`](../requirements/README.md).

- Before writing, changing, reviewing or checking a model here, load the `quint-planning` skill. It owns the layout,
  traceability, names, roles and tooling, and says where the vendored Quint skills are wrong for this repository.
- A model describes the desired state, not the current code. Never change a model to match the code; change the code,
  or ask a person to change the plan.
- A model that fails to typecheck, or an invariant a run breaks, is a planning gap. Report it to a person as a finding
  and do not weaken the model or the invariant to make the check pass.
- Requirements never link to models. A property cites its requirement as the `quint-planning` skill sets.
