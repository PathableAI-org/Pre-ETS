---
name: quint-planning
description: Pre-ETS conventions for Quint models and where they override the vendored quint-lang, quint-modeling and quint-verification skills. Use before writing, changing, reviewing or checking a Quint model in this repository, or a `.qnt` file under docs/spec.
---

# Quint planning in Pre-ETS

A Quint model here is a **planning instrument**: the behavioural technical plan that sits between an accepted
requirement in [`docs/requirements`](../../../docs/requirements/README.md) and the code agents write from it. The
vendored skills own the language and the modelling flow: [`quint-lang`](../quint-lang/SKILL.md) for syntax and the
CLI, [`quint-modeling`](../quint-modeling/SKILL.md) for building or reviewing a model (start from its
`guidelines/from-requirements.md`), [`quint-verification`](../quint-verification/SKILL.md) for planning checks. This
skill adds only what differs in this repository; where they conflict, this skill wins.

## Goals

[`docs/spec`](../../../docs/spec/README.md) is for planning only: a model makes a plan precise, and its checks find
the cases the plan has not handled before anyone writes code from it.

Non-goals:

- conformance checking of the code against a model;
- models as test evidence;
- changing a model to match the code;
- telemetry in models.

## What a model on `main` means

A model on `main` is an accepted plan, and it passes `check` (see [Gates](#gates)). Drafts, sketches and unresolved
open questions do not merge: settle them, or keep the model on its branch.

## Where the vendored skills are wrong or too broad

The vendored skills are pinned at v0.35.0 and kept unmodified so `gh skill update` can replace them. They lag the CLI:

- **Witnesses are deprecated.** Write first-class `invariant` and `observation` definitions (v0.34+), never
  `// @invariant` comments or `--witnesses`. Every `invariant` of the main module is checked and every `observation`
  is reported as reached or not without a flag; `--observation O` shows a trace reaching `O` and fails when none
  does. Read the skills' witness advice as observation advice.
- **`--invariant` and `--invariants` replace** the declared invariants instead of adding to them.
- When a skill and the CLI disagree, the CLI wins: `quint <command> --help`, then the
  [changelog](https://github.com/quint-co/quint/blob/main/CHANGELOG.md).
- Install Quint through the project, never globally (`cli.md` says `npm i -g`); see [Tooling](#tooling).
- The skills lean toward distributed consensus. Our models are single-service lifecycles (sessions, authentication):
  skip Choreo and treat the browser, identity provider, Redis and clock as nondeterministic actions in `step`.

## Layout

- Models live in [`docs/spec`](../../../docs/spec/README.md) as plain `.qnt` files: one design model per component.
- A component's entry module is `docs/spec/<component>.qnt`, or `docs/spec/<component>/<component>.qnt` when one file
  is not enough; the other files of the folder are modules the entry imports. Every `.qnt` file is an entry or
  imported by one.
- An entry module declares no free `const`: instantiate a parameterised module in it.
- The model says what it covers, what it leaves out and which requirements it cites, in its header comment. Add a
  `README.md` only where it helps a reader.
- An optional `<component>.check.json` beside the entry holds run and TLC settings only (see [Gates](#gates)).
- A contract between components is an explicit `assumes` / `guarantees` section in each model's header or README,
  checked by review.

## Traceability

- A property that comes from a requirement cites it in the comment directly above it as `PREETS-AREA-NNN ACn`.
- Every other property is tagged `technical` there. It is a design decision of the user's, approved in the model's
  pull request, and carries no ID. A `technical` property that someone outside the component comes to rely on is a
  requirement gap: note that impact in the pull request and raise it through `requirements-author`.
- Links run one way: a model cites requirements, and requirements never link to models. Coverage is a grep for the
  requirement's IDs.
- The **boundary test**: a statement belongs in a requirement when a user, API client, operator or auditor would notice
  it being violated. Everything else behavioural belongs in the model.

## Gaps

A gap or ambiguity found while modelling is a finding, never a guess. Mark it as an open question in the model, stop,
and ask the user to change the requirement first (through `requirements-author`); finish the model against the
changed requirement. A model with an open question does not merge.

## Gates

`pnpm --filter @pathableai/pre-ets-spec check` runs every gate, locally and in the `ci-spec` workflow on every pull
request. A failure is a planning gap ([Gaps](#gaps)).

- `quint typecheck` on every `.qnt` file.
- On each entry module: `quint run` with a fixed seed and fixed `--max-samples` and `--max-steps`; one
  `quint run --observation` per observation, which fails when the observation is unreachable; `quint test`;
  `quint verify --backend tlc` under a per-model timeout, where a timeout fails; and a deadlock check, which runs TLC
  on the entry compiled to TLA+ with deadlock detection on, under the same timeout, and fails when a reachable state
  has no next step. `quint verify` turns that detection off, so a model ends in an explicit stutter action (a
  `finished` action that changes nothing once the lifecycle is over) rather than leaving its last state with no step.
- A traceability lint, which fails on a property with neither citation nor `technical` tag, a cited ID with no file
  under `docs/requirements`, a file under `docs/requirements` that links into `docs/spec`, a `.qnt` file no entry
  imports, and a free `const` in an entry module.
- The workspace's own tests, which show each gate failing on a committed fixture under `docs/spec/test/fixtures/`.
  Discovery skips that folder.

`<component>.check.json` may change the seed, `maxSamples`, `maxSteps`, `verifyTimeoutSeconds` and the TLC JVM
settings (`tlc`); it switches no gate off.

## Names

Names come from `GLOSSARY.md`; a new concept goes there first, through the `domain-modeling` skill. Action names for
domain events use the words of the requirement's Observability obligations. Models carry no telemetry.

## Roles

- The **user owns** the state types and the properties: get both approved before writing actions, as
  `quint-modeling`'s steps already require.
- The agent writes the Quint.
- Review is by a fresh-context reviewer that applies
  [`quint-modeling/guidelines/review.md`](../quint-modeling/guidelines/review.md) plus this skill.
- Quint Studio is not part of this workflow: it models from code, so its properties restate the code.

## Tooling

- `docs/spec` is the private pnpm workspace `@pathableai/pre-ets-spec`. Its `package.json` pins `@informalsystems/quint`
  as an exact dev dependency: run Quint as `pnpm --filter @pathableai/pre-ets-spec exec quint <command>`, never globally.
- JDK 21 or later is required: `check` fails without it and never skips TLC. TLC runs from the Apalache distribution
  that Quint downloads to `~/.quint` on first use.
- Report a simulation honestly: "no counterexample in N traces, max-steps M, seed S", never "proved".

## Background

[Quint for agent-driven specification](../../../docs/research/quint-agent-resources.md) is the research snapshot behind
these choices: ecosystem, practices, real-world evidence and open gaps. Parts of it predate the decisions
above.
