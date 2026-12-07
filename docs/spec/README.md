# Specifications

This folder holds specs in the `formal-specs` plugin's format: literate Markdown that defines a feature's claims
formally before development. A spec differs from [`docs/requirements`](../requirements/README.md), which states
behavior in words. The repository's rules for specs (claim IDs, spelling, tools, prerequisites, tangling) are in
[`.agents/planning.md`](../../.agents/planning.md#specs).

No real spec exists yet. [`examples/booking/`](examples/booking/README.md) is one small example of each part, with its
own toy domain:

| File          | Holds                                                 | Tool  |
| ------------- | ----------------------------------------------------- | ----- |
| `README.md`   | Scope, claim map, glossary, decisions and limits      | none  |
| `domain.md`   | Domain model and stored state, with `check` and `run` | Alloy |
| `pipeline.md` | Evidence table for ordering rules, checked in Alloy   | Alloy |
| `booking.md`  | Behavior model of several actors                      | Quint |
| `rules.md`    | Properties and named examples                         | none  |

## Commands

- `pnpm --filter @pathableai/pre-ets-spec check` runs the Quint and Alloy checks on every spec here and exits non-zero
  if any step failed.
- `pnpm spell:spec` spell checks the Markdown here; add a project word to [`cspell.json`](../../cspell.json). The
  pre-commit hook and CI run it.

CI runs both in the `CI / Spec` job, which is not a required check.
