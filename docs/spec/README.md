# Specifications

This folder holds specs in the `formal-specs` plugin's format: literate Markdown that defines a feature's claims
formally before development. A spec differs from [`docs/requirements`](../requirements/README.md), which states
behavior in words. The repository's rules for specs (claim IDs, spelling, tools, prerequisites, tangling) are in
[`.agents/planning.md`](../../.agents/planning.md#specs).

## What is here

- [`pipeline.md`](pipeline.md): the one request pipeline every spec adds its rows to, checked in Alloy.
- [`tenant-resolution/`](tenant-resolution/README.md): how a request gets its one tenant, and its two failure outcomes.
- [`tenant-secrets/`](tenant-secrets/README.md): how a tenant names the secrets it needs without its configuration
  holding them.

[`examples/booking/`](examples/booking/README.md) is one small example of each part, with its own toy domain:

| File          | Holds                                                 | Tool  |
| ------------- | ----------------------------------------------------- | ----- |
| `README.md`   | Scope, claim map, glossary, decisions and limits      | none  |
| `domain.md`   | Domain model and stored state, with `check` and `run` | Alloy |
| `pipeline.md` | Evidence table for ordering rules, checked in Alloy   | Alloy |
| `booking.md`  | Behavior model of several actors                      | Quint |
| `rules.md`    | Properties and named examples                         | none  |

## Pipeline claims

Claims about the shared [pipeline](pipeline.md) that no single feature owns. Feature claims checked in the pipeline stay
in their feature's claim map.

| ID            | Claim                                                                                        | Shape | Serves                        | Held by     |
| ------------- | -------------------------------------------------------------------------------------------- | ----- | ----------------------------- | ----------- |
| SPEC-PIPE-001 | No request is ever served by a deployment that did not start with valid system configuration | Order | PREETS-TENANT-004 AC2; design | pipeline.md |
| SPEC-PIPE-002 | Starting a deployment never needs anything tenant resolution gives                           | Order | PREETS-TENANT-004 AC2         | pipeline.md |

## Commands

- `pnpm --filter @pathableai/pre-ets-spec check` runs the Quint and Alloy checks on every spec here and exits non-zero
  if any step failed.
- `pnpm spell:spec` spell checks the Markdown here; add a project word to [`cspell.json`](../../cspell.json). The
  pre-commit hook and CI run it.

CI runs both in the `CI / Spec` job, which is not a required check.
