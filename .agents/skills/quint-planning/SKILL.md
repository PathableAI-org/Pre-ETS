---
name: quint-planning
description: Pre-ETS conventions for Quint models and where they override the vendored quint-lang, quint-modeling and quint-verification skills. Use before writing, changing, reviewing or checking a Quint model in this repository, or a `.qnt` file under docs/spec.
---

# Quint planning in Pre-ETS

**Provisional.** This skill records a time-boxed experiment (started 2026-12-02, about two weeks). Its decisions hold
until the experiment's go/no-go; until then Quint has no CI gate, and the only other guidance for it is the
[`docs/spec`](../../../docs/spec/AGENTS.md) folder's and the root `AGENTS.md` pointer to it.

A Quint model here is a **planning instrument**: the behavioural technical plan that sits between an accepted
requirement in [`docs/requirements`](../../../docs/requirements/README.md) and the code agents write from it. The
vendored skills own the language and the modelling flow: [`quint-lang`](../quint-lang/SKILL.md) for syntax and the
CLI, [`quint-modeling`](../quint-modeling/SKILL.md) for building or reviewing a model (start from its
`guidelines/from-requirements.md`), [`quint-verification`](../quint-verification/SKILL.md) for planning checks. This
skill adds only what differs in this repository; where they conflict, this skill wins.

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

- Models live in [`docs/spec`](../../../docs/spec/README.md), one durable model per component: `<component>.qnt`, or a
  `<component>/` folder of plain `.qnt` files when one file is not enough. The model says what it covers, what it leaves
  out and which requirements it cites, in its header comment or the folder's `README.md`. Literate specs are deferred.
- **L0** translates the component's requirements into Quint and nothing more: every property cites a requirement, and
  L0 adds no design.
- **L1** is the technical design. It maps its state to L0's, and L0's invariants are checked on L1.
- A contract between components is an explicit `assumes` / `guarantees` section in each model's README, checked by
  review.

## Traceability

- A property that comes from a requirement cites it in a comment as `PREETS-AREA-NNN ACn`.
- Every other property is tagged `technical`. It is a design decision of the user's, approved in the model's pull
  request, and carries no ID. Promote it to a requirement once someone outside the component relies on it.
- Links run one way: requirements never link to models. Coverage is a grep for the requirement's IDs.
- The **boundary test**: a statement belongs in a requirement when a user, API client, operator or auditor would notice
  it being violated. Everything else behavioural belongs in the model.

## Gaps

A gap or ambiguity found while modelling is a finding, never a guess. Mark it as an open question in the model, stop,
and ask the user to change the requirement first (through `requirements-author`); finish the model against the
changed requirement.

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

- Quint is meant to be the pinned dev dependency `@informalsystems/quint` 0.35.0, run as `pnpm exec quint`. Until it
  lands, `pnpm dlx @informalsystems/quint@0.35.0 <command>` runs the same version. `typecheck`, `run` and `test` need
  only Node.
- Exhaustive checks (`quint verify --backend tlc`, preferred over `quint run` for small models) need JDK 21 or later.
  When `java -version` reports none, leave `verify` unrun, say so, and report simulation honestly: "no counterexample
  in N traces, max-steps M, seed S", never "proved".

## Background

[Quint for agent-driven specification](../../../docs/research/quint-agent-resources.md) is the research snapshot behind
these choices: ecosystem, practices, real-world evidence and open gaps. Its Studio and literate-spec sections predate
the decisions above.
