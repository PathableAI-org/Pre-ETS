---
name: requirements-bdd-review
description: Review requirements BDD scenarios, step implementations, and slice evidence against main-branch requirements; report findings without editing by default.
---

# Review requirements BDD

Read [Conventions](#conventions) below, the `review-evidence` skill, and
[step guidance](../../../tests/bdd/steps/README.md). Follow the requirements register's
[public-source attribution rule](../../../docs/requirements/README.md#public-source-attribution).

Inspect the requested changes, their scenario callers, inherited/direct requirement tags, step bindings, and
relevant helpers. Resolve IDs against current `origin/main` and report the baseline revision. PR-only requirement
additions or expansions cannot justify assertions. If current baseline access is unavailable, report that
limitation without pretending approval is established. Consult explicitly associated PR issues for slice context
when accessible; issue text cannot expand the promise and missing optional context alone is not a defect.

Assess whether every product assertion serves a referenced requirement and whether actual observations establish
the declared slice. Inspect steps and helpers for hidden presentation or technical obligations and setup hooks
for product assertions. Require distinct evidence rather than exhaustive permutations. Ground proposed additions
in requirement IDs; flag desirable undocumented behavior separately for consideration.

Respect feature-level `@partial` and its stated evidence/gaps. Partial coverage is legitimate, but executable
scenarios must pass and substantiate their claimed outcomes. Suggest tag removal only when that feature and
its step implementations establish the full applicable scope of all feature/scenario references. Do not
equate completeness, issue closure, discovery, or tag removal with reviewed runtime verification.

Return actionable findings with requirement IDs, scenario/step locations, consequences, and bounded corrections.
Separate defects, requirement gaps, and access/evidence limitations. If no defects are found, say so and state
the review's limits and what execution evidence was actually inspected.

Do not edit by default. When corrections are requested, preserve the main-branch promise and slice boundaries.
Do not generate a traceability matrix, rewrite historical artifacts, change requirement status, implement
product behavior, commit implicitly, or write to GitHub.

## Conventions

These conventions are the same in the requirements BDD author, review and scaffold skills.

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

### Requirement tags

Use lowercase requirement-ID tags: `PREETS-TENANT-003` becomes `@preets-tenant-003`. Every scenario carries or
inherits the IDs of the requirements it provides evidence for. Feature-level tags apply to every scenario; put
differing or additional IDs on individual scenarios. Reference existing IDs, and add a tag only when the scenario
contributes evidence for that requirement. An ID establishes traceability, not complete verification.

### Partial coverage

Apply `@partial` at feature level when the feature's scenarios establish only part of any referenced requirement,
and describe the evidence established and the remaining gaps in the feature description. Incomplete coverage is
legitimate; the claimed slice still needs convincing evidence.

`@partial` describes evidence scope. It never skips scenarios, relaxes assertions, or permits failing, undefined, or
pending steps: tagged scenarios run and must pass like any other active scenario. It is independent of the
register's `partial` verification value.

Remove `@partial` only when that feature's scenarios and step implementations establish the full applicable scope
of all its referenced requirements, including scenario-level IDs. A completed issue, evidence in another feature, or
a passing slice alone is no reason to remove it. Removing it does not establish reviewed runtime verification.
