# Planning

This is the planning file the `pathable-engineering` planning skills read (`grilling`, `grill-me`, `grill-with-docs`
and `domain-modeling`). The skills hold the method; this file holds what is specific to Pre-ETS. Links are relative to
`.agents/`.

## Plans

### Delivery

Seed the design tree from the sections of the [delivery issue template](../.github/ISSUE_TEMPLATE/delivery.md), in
this order. Link the owning documents; do not restate their rules. They win on any conflict, and the
[constitution](../.specify/memory/constitution.md) wins over them.

1. **Outcome** first: the capability or enabling result the delivery gives. Everything else depends on it.
2. **Requirements**: the accepted requirement IDs and the exact AC numbers the outcome covers, and any partial
   coverage. Only requirements merged into `main` are accepted; a proposed one is a dependency, not scope, and new or
   changed behavior needs a requirement first. Read the [requirements guide](../docs/requirements/README.md) and look
   up the entries.
3. **In scope** and **Out of scope**: included behavior and conditions, enabling work tied to the criteria it supports,
   and adjacent work or undecided policy left out. Read the [delivery guide](../docs/delivery/README.md), the strategy
   documents and workspace guides that [AGENTS.md](../AGENTS.md) routes the change to. Do not invent policy to settle
   a question; an unresolved product decision becomes a dependency.
4. **Dependencies**: prerequisites and unresolved decisions, with start dependencies kept apart from shipping gates.
5. **Risk**. Recommend a value on each axis of the [risk matrix](../docs/engineering/git-workflow.md#risk),
   reversibility, blast radius, and data, with its reason, from the floors the classifier's path lists would set. Name
   the regulatory attribute from the linked requirement IDs, and name the irreversible change for R3. When it is
   unclear which value applies, recommend the higher one. The maintainer sets the values. Say so when the regulatory
   attribute comes from a requirement classified `Regulatory` or `Security`: the maintainer cannot set it aside
   without a feature-specific exception under the
   [constitution's governance](../.specify/memory/constitution.md#governance).
6. **Verification**: the evidence each claim needs, from what the risk requires in
   [Verification by risk](../docs/engineering/verification-harness.md#verification-by-risk) and
   [Testing as evidence](../docs/engineering/testing/README.md), then whether each check is durable or one-off.

**Completion evidence** follows from the earlier answers; confirm it last.

## After grilling

- Delivery:
  1. If the delivery needs new or changed behavior that no accepted requirement covers, run `requirements-author` to
     propose it in a requirements pull request. Delivery scope waits until that pull request merges.
  2. Then run `delivery-plan` on the accepted requirement IDs to draft the plan and its proposed delivery issues, as
     the [delivery guide](../docs/delivery/README.md) describes.

## Vocabulary

- The requirement area tokens (`TENANT`, `SESSION`, `SECURITY`, `HIPAA`, `INFRA`, `ONSITE`, and any other token
  already allocated) and the wording of accepted requirements under `docs/requirements/`, including the shared source
  context in `docs/requirements/context/`. Read the [requirements guide](../docs/requirements/README.md) for how they
  are organized.
- The strategy documents: [multi-tenancy](../docs/multi-tenancy.md), [authentication](../docs/authentication.md),
  [session state](../docs/session-state.md) and [domain persistence](../docs/domain-persistence.md).
- The code: module, service, schema and type names in the workspace that owns the concept, found through that
  workspace's `AGENTS.md`.

Requirements own behavior and the strategy documents own design.

Example: "The session requirements use 'session' for the authenticated application session that idles out, but you
seem to mean one coaching visit with a participant. The on-site requirements call that a service record. Which do you
mean?"

## Cross-checks

Check that the requirements, the strategy documents and the code agree. A contradiction with an accepted requirement
goes to the person as a requirements decision, and code that departs from an accepted contract is a defect for a
delivery to fix.

## Edge cases

A coach who opens the same tenant in two tabs, a service record started but given no end time, a request whose host
names a tenant different from the one its session is bound to, a record deleted from the ordinary workflow but still
retained.

## Decisions

Route each decision to its owner:

- **Product behavior**: a new or changed requirement, proposed through the `requirements-author` skill in a
  requirements pull request. Never edit a requirement directly.
- **A principle**: a proposed amendment to the [constitution](../.specify/memory/constitution.md), stated as its
  [governance](../.specify/memory/constitution.md#governance) section requires.
- **Design of an existing strategy**: that strategy document, in the change that makes the design true.
- **Process, roles, models or tooling**: the owning document under `docs/engineering/`, as the routing table in
  [AGENTS.md](../AGENTS.md) assigns it.

There is no ADR directory.

## Glossary writes

propose

## Extra rules

- Follow the [public-source attribution](../docs/requirements/README.md#public-source-attribution) rule: never name a
  specific partner or client.
- The [constitution](../.specify/memory/constitution.md) owns the principles and governs conflicts.

## Specs

The `formal-specs` plugin's skills (`spec-writing`, `spec-check`, `alloy-lang`) read this section. It is the one owner
of these rules; the [spec README](../docs/spec/README.md) and [spec AGENTS.md](../docs/spec/AGENTS.md) link here.

- **Spec root:** `docs/spec`. A spec is a folder of literate Markdown files; `docs/spec/examples/booking/` is an
  example, not a real spec, and `docs/spec/tenant-resolution/` is the first real one.
- **Requirements:** `docs/requirements`, as the [requirements guide](../docs/requirements/README.md) describes. A claim's
  `Serves` column holds a requirement ID, `design`, or `example`.
- **Glossary:** the root `GLOSSARY.md`.
- **Spelling:** specs use US spelling ("behavior", "modeled"); `cspell` enforces `en-US`. The plugin's own prose uses
  British spelling, and ours does not.
- **Claim IDs:** `SPEC-<AREA>-NNN`, such as `SPEC-BOOK-001`. Cite the ID on the line before the Alloy fact, assertion or
  `check`, or the Quint invariant or observation, that holds the claim.
- **Check command:** `pnpm --filter @pathableai/pre-ets-spec check`, which needs JDK 21 or later (Alloy needs 17,
  `quint verify` needs 21); spelling: `pnpm spell:spec`.
- **Tools:** Alloy 6.2.0, fetched on first use into `${XDG_CACHE_HOME:-~/.cache}/pre-ets-spec` and checked against a
  pinned SHA-256; Quint 0.35.0, an exact dev dependency of `@pathableai/pre-ets-spec`, which downloads TLC and
  Apalache to `~/.quint` on first use. Run Quint as `pnpm --filter @pathableai/pre-ets-spec exec quint <command>`,
  never globally.
- **Tangling:** the workspace tangler (`docs/spec/scripts/tangle.ts`) replaces `lmt`. A block's label is a path from
  `docs/spec`, such as `quint examples/booking/booking.qnt +=`; blocks with one label join in order across files, and
  the result is written to a temporary folder, never into the tree.
- **Quint rules:**
  - The check runs a tangled file's main module when `init` and `step` are visible in it, its own or brought in by an
    unqualified import or instance. A main module that declares a `const` is a library: it is only typechecked, and the
    model that instantiates it with chosen constants is run.
  - Write first-class `invariant` and `observation` definitions, not `val` plus a witness. `--invariant` and
    `--invariants` replace the declared invariants instead of adding to them. When a skill and the CLI disagree, the CLI
    wins.
  - Report a simulation as "no counterexample in N traces, max-steps M, seed S", never "proved".
- **Gaps:** a spec describes the desired state, not the current code. A failing check is a planning gap: never weaken a
  model, invariant or assertion to make it pass.
