# Specifications

This folder holds specs in the `formal-specs` plugin's format: literate Markdown that defines a feature's claims
formally before development. Prose, an Alloy domain model, evidence tables, a Quint behaviour model and rules live
together, and the checks read the code blocks in the Markdown. A spec describes the desired behavior, not the current
code. It differs from [`docs/requirements`](../requirements/README.md), which states behavior in words.

No real spec exists yet. [`examples/booking/`](examples/booking/README.md) is one small example of each part, with its
own toy domain, and cites no Pre-ETS requirement.

## Parts of a spec

| File          | Holds                                                       | Tool  |
| ------------- | ----------------------------------------------------------- | ----- |
| `README.md`   | Scope, claim map, glossary, decisions and limits            | none  |
| `domain.md`   | Domain model and stored state, with `check` and `run`       | Alloy |
| `pipeline.md` | Evidence table for ordering rules, checked in Alloy         | Alloy |
| `booking.md`  | Behaviour model of several actors (any name, one per model) | Quint |
| `rules.md`    | Properties and named examples                               | none  |

Alloy files open with a YAML header and hold `alloy` blocks. Quint files hold blocks whose info string is
`quint <file>.qnt +=`; the blocks of one target join in document order. Every check cites a claim ID such as
`SPEC-BOOK-001` from the claim map, in a comment on the line before it. The `formal-specs` skills `spec-writing` and
`spec-check` own the style; [`.agents/planning.md`](../../.agents/planning.md#specs) holds the repository's choices.

## Checks

- `pnpm --filter @pathableai/pre-ets-spec check` tangles the literate Quint into a temporary folder and runs
  `quint typecheck`, a fixed-seed `quint run`, one `quint run` per observation and `quint verify --backend tlc` on each
  runnable model. It then runs every command of every literate Alloy file: each `check` must be UNSAT and each `run`
  must be SAT. It runs every step, prints each result and exits non-zero if any failed.
- `pnpm spell:spec` spell checks the Markdown here with `cspell`; add a project word to
  [`cspell.json`](../../cspell.json). The pre-commit hook and CI run it.
- Prerequisite: JDK 21 or later. Alloy 6.2.0 is downloaded on first use into
  `${XDG_CACHE_HOME:-~/.cache}/pre-ets-spec`, and Quint downloads Apalache and TLC to `~/.quint`. Nothing installs
  globally.

CI runs both in the `CI / Spec` job, which is not a required check. CI does not plant bugs or test for vacuity; the
`spec-checker` agent does that, and the `spec-reviewer` agent reviews claim maps and layout.
