# Planning

This is the planning file the `pathable-engineering` planning skills read (`grilling`, `grill-me`, `grill-with-docs`
and `domain-modeling`). The skills hold the method; this file holds what is specific to Pre-ETS. Links are relative to
`.agents/`.

## Plans

### Delivery

Seed the design tree from the sections of the [delivery issue template](../.github/ISSUE_TEMPLATE/delivery.md), in
this order. Link the owning documents; do not restate their rules. They win on any conflict.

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
   ([Recording and changing risk](../docs/engineering/git-workflow.md#recording-and-changing-risk)).
6. **Verification**: the evidence each claim needs, from what the risk requires in
   [Verification by risk](../docs/engineering/verification-harness.md#verification-by-risk) and
   [Testing as evidence](../docs/engineering/testing/README.md), then whether each check is durable or one-off.

**Completion evidence** follows from the earlier answers; confirm it last.

### Operations expectation

Seed the design tree in this order. The `formal-specs` plugin's `operations-writing` skill holds the method and
[Operations](#operations) holds the Pre-ETS rules; do not restate them.

1. **Who runs the system and what they rely on**: an operator, on-call, or a developer deploying or setting up
   Pre-ETS, and the one [area](#operations) the need falls in. A need a user, API client or auditor would notice is a
   requirement: stop and route it as [Decisions](#decisions) says.
2. **What they must tell apart**: the outcomes the person names and tells apart, or the state they rely on, with no
   signal named. Look up the outcomes in the accepted requirements and the [glossary](../GLOSSARY.md).
3. **What a deploy or rollback must preserve**: ordering, compatibility between releases, and any limit, as a named
   term whose value goes under Limits.
4. **Which requirements it serves**: accepted requirement IDs merged into `main`, none retired; none for a
   cross-cutting need.
5. **Where the obligation comes from**: attributable sources, under the
   [public-source attribution](../docs/requirements/README.md#public-source-attribution) rule.

The **Verification Plan** follows from the earlier answers; confirm it last.

## After grilling

- Delivery:
  1. If the delivery needs new or changed behavior that no accepted requirement covers, run `requirements-author` to
     propose it in a requirements pull request. Delivery scope waits until that pull request merges.
  2. Then run `delivery-plan` on the accepted requirement IDs to draft the plan and its proposed delivery issues, as
     the [delivery guide](../docs/delivery/README.md) describes.
- Operations expectation: run the `formal-specs` plugin's `write-operations-expectation` skill to propose it in its own
  pull request. When it serves a requirement that is not yet accepted, it waits until that requirement's pull request
  merges.

## Vocabulary

- The requirement area tokens (`TENANT`, `SESSION`, `SECURITY`, `HIPAA`, `INFRA`, `ONSITE`, and any other token
  already allocated) and the wording of accepted requirements under `docs/requirements/`, including the shared source
  context in `docs/requirements/context/`. Read the [requirements guide](../docs/requirements/README.md) for how they
  are organized.
- The wording of accepted operations expectations under `docs/operations/`, as [Operations](#operations) organizes
  them.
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
- **What operators, on-call or a developer running the system rely on**: a new or changed operations expectation,
  proposed through the `formal-specs` plugin's `write-operations-expectation` skill, which serves the requirements it
  supports. It is never a section of a requirement.
- **Design of an existing strategy**: that strategy document, in the change that makes the design true.
- **Process, roles, models or tooling**: the owning document under `docs/engineering/`, as the routing table in
  [AGENTS.md](../AGENTS.md) assigns it.

There is no ADR directory.

## Glossary writes

propose

## Extra rules

- Follow the [public-source attribution](../docs/requirements/README.md#public-source-attribution) rule: never name a
  specific partner or client.

## Requirements

The `formal-specs` plugin's `requirement-writing` skill reads this section. The
[requirements guide](../docs/requirements/README.md) owns each rule it points to:

- **Root, layout and IDs:** `docs/requirements/`, IDs `PREETS-AREA-NNN`:
  [organization and discovery](../docs/requirements/README.md#organization-and-discovery).
- **Template and classifications:** [`docs/requirements/templates/area.md`](../docs/requirements/templates/area.md):
  [requirement format](../docs/requirements/README.md#requirement-format).
- **Retired:** `docs/requirements/deprecated/`: [authority and history](../docs/requirements/README.md#authority-and-history).
- **Evidence:** [evidence ownership and traceability](../docs/requirements/README.md#evidence-ownership-and-traceability).
- **Operator needs:** [operator needs](../docs/requirements/README.md#operator-needs).
- **Extra rules:** [writing rules](../docs/requirements/README.md#writing-rules) and the allowed optional sections in
  [requirement format](../docs/requirements/README.md#requirement-format).

## Operations

The `formal-specs` plugin's skills (`operations-writing`, `write-operations-expectation`) and its `operations-reviewer`
agent read this section. It is the one owner of these rules; the [operations guide](../docs/operations/README.md)
links here.

- **Root:** `docs/operations/`. One expectation per Markdown file, named by its ID alone, in its area's subfolder:
  `diagnosis/`, `health/`, `deployment/`, `environments/` or `recovery/`. The filesystem is the index; no list of
  expectations is kept.
- **ID format:** `PREETS-OPS-NNN`, such as `PREETS-OPS-001`. Numbers are allocated in one sequence from `001` across
  active and retired expectations, whatever their area, and never reused. An expectation keeps its ID when it moves.
  `OPS` is reserved for operations expectations and is never a requirement area token.
- **Areas:** the plugin's five defaults: Diagnosis, Health, Deployment, Environments and Recovery.
- **Template:** [`docs/operations/templates/expectation.md`](../docs/operations/templates/expectation.md). A template
  allocates no ID.
- **Retired:** `docs/operations/deprecated/<area>/`, keeping the ID and historical content, with the reason and any
  replacement IDs.
- **Serves:** requirement IDs under the [requirements root](#requirements).
- **Extra rules:**
  - The [requirements guide](../docs/requirements/README.md) applies to expectations as to requirements for
    authority by merge, public-source attribution, verification plans, evidence ownership, and its ban on structural
    validators.
  - Engineering design says which signal meets an expectation: [Observability](../docs/observability.md) owns the
    signals and the data classes they may carry.

## Specs

The `formal-specs` plugin's skills (`spec-writing`, `spec-check`, `alloy-lang`) read this section. It is the one owner
of these rules; the [spec README](../docs/spec/README.md) and [spec AGENTS.md](../docs/spec/AGENTS.md) link here.

- **Spec root:** `docs/spec`. A spec is a folder of literate Markdown files; `docs/spec/examples/booking/` is an
  example, not a real spec, and `docs/spec/tenant_resolution/` is the first real one.
- **Requirements:** `docs/requirements`, as the [requirements guide](../docs/requirements/README.md) describes. A claim's
  `Serves` column holds a requirement ID, an operations expectation ID (`PREETS-OPS-NNN`, [Operations](#operations)),
  `design`, or `example`.
- **Glossary:** the root `GLOSSARY.md`.
- **Spelling:** specs use US spelling ("behavior", "modeled"); `cspell` enforces `en-US`. The plugin's own prose uses
  British spelling, and ours does not.
- **Claim IDs:** `SPEC-<AREA>-NNN`, such as `SPEC-BOOK-001`. Cite the ID on the line before the Alloy fact, assertion or
  `check`, or the Quint invariant or observation, that holds the claim.
- **System claims:** `SPEC-SYS` is the area for claims that span features, held in `docs/spec/system.md`, which opens
  every feature's decision tables.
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

## Test seams

The `pathable-engineering` plugin's `plan-verification` skill reads this section through its test-seams reference,
which owns what a test seam is and the rules for one. This section is the one list of open test seams. A requirement,
operations expectation or spec never names a seam from it; [PREETS-INFRA-001](../docs/requirements/infrastructure/PREETS-INFRA-001.md)
blocks every test seam, listed or not, and every path under the test seam path prefix at production ingress.

- **Path prefix:** the test seam path prefix is `/_test`. Every test seam is a frontend route under it, and
  PREETS-INFRA-001 blocks the whole prefix at production ingress. A test seam outside the prefix, or a change to the
  prefix, would change what PREETS-INFRA-001 covers, so it needs the person's decision first.
- **Adding and removing:** the delivery issue that adds a test seam adds its row below with the removal condition it
  states. A removal condition is a development decision, not a requirement. The change that removes a seam removes its row and moves the evidence that used it to the production path.
  PREETS-SESSION-001 exempts every route under the prefix from authentication and relies on PREETS-INFRA-001 to block
  it, so when the last row goes, raise retiring PREETS-INFRA-001 with the person together with that exemption.

| Test seam                                                                               | What a test observes or sets up through it                                                                                                                               | Removal condition                                                                                                                                        |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /_test/tenant-config` (`packages/frontend/src/app/%5Ftest/tenant-config/route.ts`) | The parsed tenant configuration that tenant resolution selected for a request host, for comparison with the expected tenant file                                         | Development decides: removed once a production path or a contract signal shows a request's selected tenant configuration, by the delivery that brings it |
| `/_test/onsite` (`packages/frontend/src/app/%5Ftest/onsite/page.tsx`)                   | A local feedback prototype of the on-site job coaching form, served only in development; requirements scenarios also use it as a tenant-dependent page without a session | Development decides: removed once the prototype is no longer used for feedback, or the form it prototypes ships on a production path                     |
