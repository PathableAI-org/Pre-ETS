---
name: requirements-bdd-author
description: Author bounded requirements BDD scenarios for spec claims, the main-branch requirements they serve and delivery slices.
---

# Author requirements BDD

Read [Conventions](#conventions) below, the `review-evidence` skill, and the
[BDD command guide](../../../features/README.md). Follow the requirements register's
[public-source attribution rule](../../../docs/requirements/README.md#public-source-attribution).

Load the `requirements` plugin's `claim-coverage` and `claims-in-cucumber` skills and the `formal-specs` plugin's
`spec-tests` skill. Find the claims that state the requested outcomes in the claim maps under `docs/spec/`. Resolve the
requirement IDs those claims serve, any supplied requirement IDs and the slice context against current `origin/main` as
[Main-branch baseline](#main-branch-baseline) says. Inspect existing scenarios and steps before adding evidence. If an
ID or slice outcome is missing, ask for the necessary scope; if current baseline access is unavailable, report the
limitation and defer dependent assertions. Do not substitute PR-only promises, code behavior, or issue text for
requirements. Read explicitly linked spec or child issues when accessible; report unavailable context without inventing
it.

Write or update only the requested scenarios under `tests/bdd/requirements/`. Tag each new scenario with the claims it
would fail for, as [Claim tags](#claim-tags) says. Describe the claimed outcome and choose distinct observations within
the main-branch promise. Flag undocumented desirable behavior for consideration separately. Do not impose scenario
counts, error matrices, or unnecessary example permutations.

Check reused step implementations and relevant helpers for adequate observations and hidden assertions. Identify
missing bindings for scaffolding rather than claiming unwritten steps execute. Run applicable Gherkin lint,
formatting, and discovery checks; report what they establish and any missing executable bindings. Active scenarios
must ultimately execute and pass; `@partial` is not permission to skip them or leave pending steps.

Summarize claim IDs, the requirement IDs they serve, spec gaps, baseline revision, evidence slice, remaining gaps, and
actual validation results. Do not change requirements, product code or runner behavior; do not generate a separate
matrix, promote verification, commit implicitly, or write to GitHub.

## Conventions

This section owns the requirements BDD conventions. The review and scaffold skills, their Copilot instructions and the
BDD READMEs link here rather than restate them.

### Main-branch baseline

A requirement is approved for BDD when it is present in current `origin/main`. Read that version before adding a
feature or expanding a scenario's expected behavior:

```sh
git fetch origin main
git rev-parse origin/main
git show origin/main:docs/requirements/<area>/<ID>.md
```

Report the revision `git rev-parse` prints as the baseline. In GitHub review, read the current main-branch document,
not the pull request's copy or a non-main target branch. A requirement introduced or strengthened only on the pull
request branch cannot justify new assertions: merge the requirement change first. Repairs that preserve the
main-branch promise can proceed without one. When baseline access is unavailable, report that limitation and defer
dependent assertions; do not assume a local copy is current. This is the BDD source prerequisite, not a lifecycle
gate: it never sets a register entry to `accepted` or `verified`. Retired entries explain history; follow their
replacement links for current promises.

### Claim tags

A new scenario cites the spec claims it protects, in the form the planning file's [Tests](../../planning.md#tests)
section gives, such as `@SPEC-TENANT-002`, and no requirement. The claim map's `Serves` column leads from the claim to
the requirement. Read the claim as it is on the branch, and each requirement it serves by the
[baseline](#main-branch-baseline) above. When a requirement promises what the scenario would check and no claim states
it, report the spec gap to the person, as the `moving-citations.md` reference of `formal-specs:spec-tests` says.
Until they answer, the scenario may carry the [requirement's tag](#requirement-tags).

### Requirement tags

Scenarios written against a requirement keep its tag until they are moved to claims, which is a task of its own. The tag
is the requirement ID in lower case: `PREETS-TENANT-003` becomes `@preets-tenant-003`. Such a scenario carries or
inherits the IDs of the requirements it provides evidence for. Feature-level tags apply to every scenario; put differing
or additional IDs on individual scenarios. Reference existing IDs, and add a tag only when the scenario contributes
evidence for that requirement. An ID establishes traceability, not complete verification.

### Partial coverage

`@partial` belongs to requirement tags. A feature that cites only claims carries none: a part of a claim that nothing
protects is a finding, or a gap the person accepted. Apply `@partial` at feature level when the feature's scenarios
establish only part of any referenced requirement, and describe the evidence established and the remaining gaps in the
feature description. Incomplete coverage is legitimate; the claimed slice still needs convincing evidence.

`@partial` describes evidence scope. It never skips scenarios, relaxes assertions, or permits failing, undefined, or
pending steps: tagged scenarios run and must pass like any other active scenario. It is independent of the
register's `partial` verification value.

Remove `@partial` only when that feature's scenarios and step implementations establish the full applicable scope
of all its referenced requirements, including scenario-level IDs. A completed issue, evidence in another feature, or
a passing slice alone is no reason to remove it. Removing it does not establish reviewed runtime verification.
