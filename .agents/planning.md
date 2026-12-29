# Planning

This is the planning file the `pathable-engineering` planning skills read (`grilling`, `grill-me`, `grill-with-docs`,
`domain-modeling`, `to-epic`, `to-tickets`, `to-milestone` and `epic-milestone`). The skills hold the method; this
file holds what is specific to Pre-ETS. Links are relative to `.agents/`.

## Plans

### Delivery

Seed the design tree from the `pathable-engineering` `to-epic` skill's epic template plus the Requirements addition
that [Issues](#issues) sets, in this order. Link the owning documents; do not restate their rules. They win on any
conflict.

1. **Outcome** first: the capability or enabling result the delivery gives. Everything else depends on it.
2. **Consumer**: who needs it and why, or internal.
3. **Requirements**: the accepted requirement IDs and the exact AC numbers the outcome covers, and any partial
   coverage. Only requirements merged into `main` are accepted; a proposed one is a dependency, not scope, and new or
   changed behavior needs a requirement first. Read the [requirements guide](../docs/requirements/README.md) and look
   up the entries.
4. **In scope** and **Out of scope**: included behavior and conditions, enabling work tied to the criteria it supports,
   and adjacent work or undecided policy left out. Read the specs and workspace guidance that [AGENTS.md](../AGENTS.md)
   routes the change to. Do not invent policy to settle a question; an unresolved product decision becomes a
   dependency.
5. **Dependencies**: prerequisites and unresolved decisions, with start dependencies kept apart from shipping gates.
6. **Risk**: recommend each of the four values of the [risk matrix](skills/orchestrate/risk.md#the-risk-matrix)
   (reversibility, blast radius, data and the regulatory attribute), each with its reason, from the floors the
   [classifier](skills/orchestrate/risk.md#floors-and-the-classifier) would set. Name the regulatory attribute from the
   linked requirement IDs, and name the irreversible change for R3. When it is unclear which value applies, recommend
   the higher one. The maintainer sets the values. Say so when the regulatory attribute comes from a requirement
   classified `Regulatory` or `Security`: the maintainer cannot set it aside
   ([Recording and changing risk](skills/orchestrate/risk.md#recording-and-changing-risk)).
7. **Verification**: the seams that show the outcome and what each shows; numbered claims when the work is
   [verifier-required](skills/orchestrate/risk.md#process-by-risk); then whether each check is durable or one-off, as
   the `plan-verification` skill says, with the [evidence channels](verification-harness.md#evidence-channels) of the
   verification harness.
8. **Implementation approach**: one pull request, or child issues through `to-tickets`.

**Completion evidence** follows from the earlier answers; confirm it last.

### Milestone

Seed the design tree from the `pathable-engineering` `to-milestone` skill's description template, in this order:

1. **Goal** first: what the milestone gives. Everything else depends on it. A goal that needs new product behavior
   becomes a requirement issue, not a spec.
2. **Outcomes**: what a consumer or contributor can do once the milestone is done.
3. **Guarantees**: testable statements every spec in the milestone must keep true.
4. **Completion boundary**: what must be true for the milestone to be done, and what may follow later.
5. **Out of scope**: adjacent work and undecided policy left out.
6. **Draft specs** and their blocked-by order.

### Requirement

For a requirement with the Operations classification, seed the design tree in this order. The `requirements` plugin's
`operations-writing` skill holds the method and [Operations](#operations) holds the Pre-ETS rules; do not restate them.
For any other requirement, use the kind's default tree.

1. **Who runs the system and what they rely on**: an operator, on-call, or a developer deploying or setting up
   Pre-ETS, and the one [area](#operations) the need falls in. A need a user, API client or auditor would have to be
   told about has another classification: stop and route it as [Decisions](#decisions) says.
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
  2. Then run `/pathable-engineering:to-epic` to draft the spec issue.
  3. When the spec needs more than one pull request, run `/pathable-engineering:to-tickets`.
- Milestone: run `/pathable-engineering:to-milestone`, then `/pathable-engineering:epic-milestone`.
- Requirement with any classification but Operations: run `requirements-author` to propose it in a requirements pull
  request.
- Requirement with the Operations classification: run the `requirements` plugin's `write-requirement` skill to propose
  it in its own pull request. When it serves a requirement that is not yet accepted, it waits until that requirement's
  pull request merges.

## Issues

What Pre-ETS adds to the shared issue rules of `to-epic`, `to-tickets`, `to-milestone` and `epic-milestone`:

- **Risk-tier document:** the [risk reference](skills/orchestrate/risk.md).
- **Risk wording:** an issue's Risk tier section holds the four risk-matrix lines (Reversibility, Blast radius, Data
  and the Regulatory attribute), each with its reason, not one tier word.
- **Numbered claims:** exactly when the work is [verifier-required](skills/orchestrate/risk.md#process-by-risk), as
  the risk reference defines it. Otherwise acceptance bullets.
- **Labels:** none. The flows apply no labels; risk is recorded in the issue's Risk tier section, never as a label.
- **Template additions:** a `## Requirements` section, in the epic template after `## Consumer` and in the child issue
  template after `## Parent` (it has no Consumer). Its guidance comment, in both: "Accepted requirement IDs with
  exact AC numbers and any partial coverage, or none. Only requirements merged to the default branch are accepted; a
  proposed requirement is a dependency, not scope." Drafts and the milestone description get no additions.
- **Layers and evidence channels:** none named here, so the workspace guidance's layers and the orchestration
  profile's `docs.evidence-channels` apply.

## Vocabulary

- A "spec issue" is the plugin's epic, the GitHub issue `to-epic` writes from its epic template; a "formal spec" is a literate Alloy or Quint spec under `docs/spec/`,
  see [Specs](#specs).
- The requirement area tokens (`TENANT`, `SESSION`, `SECURITY`, `HIPAA`, `INFRA`, `ONSITE`, and any other token
  already allocated) and the wording of accepted requirements under `docs/requirements/`. Read the [requirements guide](../docs/requirements/README.md) for how they
  are organized.
- The wording of accepted operations expectations under `docs/operations/`, as [Operations](#operations) organizes
  them.
- The code: module, service, schema and type names in the workspace that owns the concept, found through that
  workspace's `AGENTS.md`.

Requirements own behavior. The [formal specs](#specs) own design claims, and each workspace's `AGENTS.md` owns its
design notes.

Example: "The session requirements use 'session' for the authenticated application session that idles out, but you
seem to mean one coaching visit with a participant. The on-site requirements call that a service record. Which do you
mean?"

## Cross-checks

Check that the requirements, the formal specs, the workspace guidance and the code agree. A contradiction with an accepted requirement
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
  proposed through the `requirements` plugin's `write-requirement` skill, which serves the requirements it
  supports. It is never a section of another requirement.
- **Design**: a design claim goes to the formal specs, and a design note to the owning workspace's `AGENTS.md`, in
  the change that makes the design true.
- **Process, roles, models or tooling**: the agent-facing owner that the
  [Where guidance lives](../AGENTS.md#where-guidance-lives) table names for the topic, such as the orchestrate
  extension for process and roles or the README for tooling.

There is no ADR directory.

## Glossary writes

propose

## Extra rules

- Follow the [public-source attribution](../docs/requirements/README.md#public-source-attribution) rule: never name a
  specific partner or client.

## Requirements

The `requirements` plugin's skills (such as `requirement-writing` and `write-requirement`) and its
`requirements-reviewer` agent read this section. The
[requirements guide](../docs/requirements/README.md) owns each rule it points to:

- **Root, layout and IDs:** `docs/requirements/`, IDs `PREETS-AREA-NNN`:
  [organization and discovery](../docs/requirements/README.md#organization-and-discovery).
- **Template:** [`docs/requirements/templates/area.md`](../docs/requirements/templates/area.md):
  [requirement format](../docs/requirements/README.md#requirement-format).
- Verification Plan: on
- Retired folder: `docs/requirements/deprecated/`
- Retired folder: `docs/operations/deprecated/`
- **Retiring:** [authority and history](../docs/requirements/README.md#authority-and-history).
- **Evidence:** [evidence ownership and
  traceability](../docs/requirements/README.md#evidence-ownership-and-traceability) for evidence outside the automated
  tests. An automated test cites spec claims, as [Tests](#tests) says.
- **Operator needs:** [operator needs](../docs/requirements/README.md#operator-needs).
- **Extra rules:** [writing rules](../docs/requirements/README.md#writing-rules) and the allowed optional sections in
  [requirement format](../docs/requirements/README.md#requirement-format).
- **Classifications:** the ones below. Where a cell is empty, the rules above hold.

| Classification | Who relies on it                                                   | Folder             | ID format        | Template                                                        | Extra fields                                 | Writing guide                     |
| -------------- | ------------------------------------------------------------------ | ------------------ | ---------------- | --------------------------------------------------------------- | -------------------------------------------- | --------------------------------- |
| Functional     | Users, API clients and auditors                                    |                    |                  |                                                                 |                                              |                                   |
| Security       | Users, API clients and auditors                                    |                    |                  |                                                                 |                                              |                                   |
| Regulatory     | Users, API clients and auditors                                    |                    |                  |                                                                 |                                              |                                   |
| Contractual    | Users, API clients and auditors                                    |                    |                  |                                                                 |                                              |                                   |
| Product        | Users, API clients and auditors                                    |                    |                  |                                                                 |                                              |                                   |
| Operations     | Operators, on-call, and developers who deploy Pre-ETS or set it up | `docs/operations/` | `PREETS-OPS-NNN` | [`expectation.md`](../docs/operations/templates/expectation.md) | `area`; `serves`; an optional Limits section | `requirements:operations-writing` |

### Operations

The rules of the Operations classification beyond its row above. This is their one owner; the
[operations guide](../docs/operations/README.md) links here. A requirement with this classification is called an
**operations expectation**.

- **Layout:** one expectation per Markdown file, named by its ID alone, in its area's subfolder:
  `diagnosis/`, `health/`, `deployment/`, `environments/` or `recovery/`. The filesystem is the index; no list of
  expectations is kept.
- **ID format:** `PREETS-OPS-NNN`, such as `PREETS-OPS-001`. Numbers are allocated in one sequence from `001` across
  active and retired expectations, whatever their area, and never reused. An expectation keeps its ID when it moves.
  `OPS` is reserved for operations expectations and is never a requirement area token.
- **Areas:** the plugin's five defaults: Diagnosis, Health, Deployment, Environments and Recovery.
- **Front matter:** no `classifications`; the folder gives the classification.
- **Template:** it allocates no ID.
- **Retiring:** move the file to `docs/operations/deprecated/<area>/`, keeping the ID and historical content, with the
  reason and any replacement IDs.
- **Serves:** IDs of requirements with any other classification.
- **Extra rules:**
  - The [requirements guide](../docs/requirements/README.md) applies to expectations as to any other requirement for
    authority by merge, public-source attribution, verification plans, evidence ownership, and its ban on structural
    validators.
  - Engineering design says which signal meets an expectation: the
    [verification harness](verification-harness.md#telemetry-conventions) owns the telemetry conventions and the
    data classes a signal may carry, and each signal's own values are in the code comment beside it.

## Specs

The `formal-specs` plugin's skills (such as `spec-writing`, `spec-check` and `assess-spec`) and its reviewer agents read
this section. It is the one owner of these rules; the [spec README](../docs/spec/README.md) and [spec
AGENTS.md](../docs/spec/AGENTS.md) link here.

- **Spec root:** `docs/spec`. A spec is a folder of literate Markdown files, such as
  `docs/spec/tenant_resolution/`.
- **Layout:** the spec is organized by phase, one folder per kind of run: `docs/spec/startup/` and
  `docs/spec/request/`. A phase is `Subject -> Reader Environment (Either Failure Result)`, and its `README.md` states
  its kind of run, environment, subject and result in one line each, with its claim map. Its parts:
  - **Environment** (`request/environment.md`): what every run of the phase assumes, owned by the phase that assumes it.
    It is a signature and a `wellFormed` predicate, never a fact, with a witness that some environment is well-formed.
    A claim of the phase takes `wellFormed[e]` in its antecedent.
  - **Subject:** the raw input of one run, invalid states included. Claims quantify over it and check validity. It is
    the pipeline's root evidence (`request/pipeline.md` starts at the raw request; `startup/pipeline.md` at the system
    configuration).
  - **Pipeline** (`<phase>/pipeline.md`): the phase's evidence table. The environment is a parameter, not a node.
  - **Result** (`startup/result.md`): what a completed run gives, in the phase's own words.
  - **Phase boundary** (`system/start.md`): the one composition file that opens the startup result, the request environment
    and every settings contribution. It holds `builds[r, e]`, a check that `builds[r, e] implies wellFormed[e]`, a
    witness that every startup result builds an environment, and every claim that spans both phases.
  - **Dependency rule:** no file under one phase opens a file under another phase. The phase boundary opens both. Feature
    folders are cross-cutting and stay where they are; a feature file may open files of both phases.
    Both pipelines extend one shared vocabulary of evidence and stages in `model/pipeline.md`, the one file kept under
    `model/` because both phases need it. The health check (`health_check/`) is a shared model too: a stage of any phase may
    run it, so any phase may open its files, and they open no phase's.
    This layout overrides the `formal-specs` layout, pipeline and producers rules it conflicts with ("each pipeline is
    one file at the spec root"; "a later pipeline takes an earlier one's final evidence as given"; "no free field for a
    produced value", for the request environment, whose fields hold the values the system configuration gives, because
    the phase boundary's `builds` ties each field a request reads to what valid system configuration gives, apart from the
    collector, which no request claim reads, and its checks catch a copy that disagrees) until the plugin adopts it
    ([PathableAI-org/agent-plugins#88](https://github.com/PathableAI-org/agent-plugins/issues/88)).
- **Requirements:** `docs/requirements`, as the [requirements guide](../docs/requirements/README.md) describes. A claim's
  `Serves` column holds a requirement ID, an operations expectation ID (`PREETS-OPS-NNN`, [Operations](#operations)),
  or `design`.
- **Glossary:** the root `GLOSSARY.md`.
- **Spelling:** specs use US spelling ("behavior", "modeled"); `cspell` enforces `en-US`. The plugin's own prose uses
  British spelling, and ours does not.
- **Claim IDs:** `SPEC-<AREA>-NNN`, such as `SPEC-TENANT-002`. Cite the ID on the line before the Alloy fact, assertion or
  `check`, or the Quint invariant or observation, that holds the claim.
- **System claims:** `SPEC-SYS` is the area for claims that span features, held in `docs/spec/system.md`, which opens
  every feature's decision tables. Claims that span the startup and request phases are held in the phase boundary file
  `docs/spec/system/start.md` (the [layout](#specs) bullet above).
- **Check command:** `pnpm --filter @pathableai/pre-ets-spec check`, which needs JDK 21 or later (Alloy needs 17,
  `quint verify` needs 21); spelling: `pnpm spell:spec`. The check skips a tangled Quint model as one unit
  when a pass marker exists for its key in `${XDG_CACHE_HOME:-~/.cache}/pre-ets-spec/passes`, and writes the marker
  only when every step for the model passed. The key is a SHA-256 over the model's bytes and those of the tangled
  files it imports, the Quint version, the Java major version and the exact commands the check runs for it.
  It skips an Alloy file the same way, with a key over the file, every spec file it opens directly or transitively
  (`open request/tenancy` maps to `request/tenancy.md`), the pinned Alloy jar's SHA-256 and the Java major version, and
  writes its marker only when every command of the file gave its expected result. An `open` that maps to no spec file
  and is not Alloy's built-in `util` library makes the file run on every check, and so does a file whose `module`
  name is not its path under `docs/spec` without `.md` (a file at the root may have no `module` line). `--force` ignores markers. Spec folder
  names, given with or without `--force` and in any order, restrict the Quint models and the Alloy files to those
  folders (everything is still tangled, and an Alloy file at the root of `docs/spec` runs only without names). It
  prints a skip line per skipped model or file and final counts of Quint models and Alloy files run and skipped. How `CI / Spec` keeps the markers is in the
  [README's continuous integration section](../README.md#continuous-integration).
- **Tools:** Alloy 6.2.0, fetched on first use into `${XDG_CACHE_HOME:-~/.cache}/pre-ets-spec` and checked against a
  pinned SHA-256; Quint 0.35.0, an exact dev dependency of `@pathableai/pre-ets-spec`, which downloads TLC and
  Apalache to `~/.quint` on first use. Run Quint as `pnpm --filter @pathableai/pre-ets-spec exec quint <command>`,
  never globally.
- **Tangling:** the workspace tangler (`docs/spec/scripts/tangle.ts`) replaces `lmt`. A block's label is a path from
  `docs/spec`, such as `quint tenant_resolution/cache.qnt +=`; blocks with one label join in order across files, and
  the result is written to a temporary folder, never into the tree.
- **Quint rules:**
  - The check runs a tangled file's main module when `init` and `step` are visible in it, its own or brought in by an
    unqualified import or instance. A main module that declares a `const` is a library: it is only typechecked, and the
    model that instantiates it with chosen constants is run.
  - Write first-class `invariant` and `observation` definitions, not `val` plus a witness. `--invariant` and
    `--invariants` replace the declared invariants instead of adding to them. When a skill and the CLI disagree, the CLI
    wins.
  - Report a simulation as "no counterexample in N traces, max-steps M, seed S", never "proved".
  - Choreo is not used for single-service lifecycles. The shared Quint skills default to Choreo.
- **Gaps:** a spec describes the desired state, not the current code. A failing check is a planning gap: never weaken a
  model, invariant or assertion to make it pass.

## Tests

The `requirements` plugin's `claim-coverage`, `claims-in-...` and `assess-tests` skills and its `test-reviewer` and
`claim-breaker` agents, and the `formal-specs` plugin's `spec-tests` skill, read this section. `claim-coverage` holds
the rules: when a claim is covered and which protection it needs. `spec-tests` adds what a spec changes, such as that an
automated test cites the spec claims it protects and never a requirement or operations expectation. This section holds
only what is specific to Pre-ETS.

- **Where tests live, and how each kind cites a claim.** Write the claim ID exactly as the claim map does, in upper
  case, so that one search finds every citation:

  | Tests                       | Where                                                                                                                                                                                                                                 | Citation                                                                                                                                                                     |
  | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Module and integration      | `packages/*/tests/`, in Vitest, or `node:test` in the backend                                                                                                                                                                         | The start of the test's title: `SPEC-TENANT-002: <the rule in words>`. In a `describe` title only when every test inside would fail for the claim                            |
  | End-to-end scenarios        | `tests/bdd/requirements/`, with steps in `tests/bdd/steps/`                                                                                                                                                                           | A tag on the scenario: `@SPEC-TENANT-002`. On the feature or rule only when every scenario under it would fail for the claim                                                 |
  | Operator-boundary scenarios | `tests/acceptance/`                                                                                                                                                                                                                   | The same tag                                                                                                                                                                 |
  | A type and its type test    | The type in its module, the type test in that workspace's `tests/`. The backend's typecheck does not read its `tests/`, so a type there has no place for a type test yet: ask the person                                              | The comment on the type's declaration, and the type test's title or a comment beside each refusal. State a refusal as a type: `@ts-expect-error` is banned here              |
  | A stored constraint         | `packages/backend/migrations/`, with a test in `packages/backend/tests/` that it rejects a violation. That test runs only with `BACKEND_TEST_DATABASE_URL` set, which CI does not do, so the claim is not covered yet: ask the person | A comment beside the constraint in the migration that adds it, and the test's title. For a constraint in an applied migration, which is never edited, the test's title alone |

  `tests/tooling/` and `tests/bdd/smoke/` protect no claim and cite none.
- **Pending claims:** a test that waits for its code is marked with Vitest's `.fails`. A claim with no tests yet, or
  whose tests cannot be marked, as with a scenario, has a row under Pending claims in
  [`tests/claims.md`](../tests/claims.md). An `it.todo` outline protects nothing and is not a mark.
- **Accepted gaps:** recorded in the same file, under Accepted gaps. Only the person accepts one.
- **Static check:** none. Find citations and unprotected claims by searching.
- **Tests that still cite a requirement or operations expectation,** by an ID in a `describe` title or a lower-case tag
  such as `@preets-tenant-003`, are being moved to claims one at a time, as the `moving-citations.md` reference of
  `formal-specs:spec-tests` says. Do not move one as a side effect of another task.

## Test seams

The `pathable-engineering` plugin's `plan-verification` skill reads this section through its test-seams reference,
which owns what a test seam is and the rules for one. This section is the one list of open test seams. A requirement,
operations expectation or spec never names a seam from it; [PREETS-INFRA-001](../docs/requirements/infrastructure/PREETS-INFRA-001.md)
blocks every test seam, listed or not, and every path under the test seam path prefix at production ingress.

- **Path prefix:** the test seam path prefix is `/_test`. Every test seam is a frontend route under it, and
  PREETS-INFRA-001 blocks the whole prefix at production ingress. A test seam outside the prefix, or a change to the
  prefix, would change what PREETS-INFRA-001 covers, so it needs the person's decision first.
- **Adding and removing:** the spec or child issue that adds a test seam adds its row below with the removal condition it
  states. A removal condition is a development decision, not a requirement. The change that removes a seam removes its row and moves the evidence that used it to the production path.
  PREETS-SESSION-001 exempts every route under the prefix from authentication and relies on PREETS-INFRA-001 to block
  it, so when the last row goes, raise retiring PREETS-INFRA-001 with the person together with that exemption.

| Test seam                                                                               | What a test observes or sets up through it                                                                                                                               | Removal condition                                                                                                                                        |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /_test/tenant-config` (`packages/frontend/src/app/%5Ftest/tenant-config/route.ts`) | The parsed tenant configuration that tenant resolution selected for a request host, for comparison with the expected tenant file                                         | Development decides: removed once a production path or a contract signal shows a request's selected tenant configuration, by the delivery that brings it |
| `/_test/onsite` (`packages/frontend/src/app/%5Ftest/onsite/page.tsx`)                   | A local feedback prototype of the on-site job coaching form, served only in development; requirements scenarios also use it as a tenant-dependent page without a session | Development decides: removed once the prototype is no longer used for feedback, or the form it prototypes ships on a production path                     |
