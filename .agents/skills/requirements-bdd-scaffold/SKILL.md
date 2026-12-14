---
name: requirements-bdd-scaffold
description: Reuse requirements BDD steps and scaffold missing TypeScript bindings for the active application-boundary suite.
---

# Scaffold requirements BDD steps

Read [Conventions](#conventions) below, the `review-evidence` skill,
[step guidance](../../../tests/bdd/steps/README.md), and the [BDD command guide](../../../features/README.md).
Follow the requirements register's [public-source attribution rule](../../../docs/requirements/README.md#public-source-attribution).

Read the requested features under `tests/bdd/requirements/`, resolve their requirement tags against current
`origin/main`, and inspect declared slices and accessible linked issues. Report unavailable current baseline
access and defer dependent scaffolding. Flag unsupported scenario promises rather than encoding them in steps.

Inspect `tests/bdd/steps/`, `tests/bdd/support/`, and `cucumber.mjs` for existing bindings and runtime ownership.
Reuse matching steps; add only missing TypeScript bindings under `tests/bdd/steps/`. Keep shared setup and process
support under `tests/bdd/support/` only when needed. Preserve strict TypeScript settings and the existing owned
Next.js HTTP boundary, using a real browser only when the claim requires an existing supported browser path.
Do not open backing-service clients, mock identity providers, invent a new runner, or generate other language stubs.

Bind steps to observations sufficient for the named requirement slice. Avoid hidden product assertions in
helpers, fixtures, or hooks and review shared-step callers before changing semantics. Reuse does not justify
extra assertions. Scaffold unresolved work explicitly rather than supplying canned success; report unfinished
bindings as incomplete work. Undefined, pending, or failing steps must be resolved before claiming an active
feature is complete, including features tagged `@partial`.

Run discovery and applicable static checks; run runtime BDD only with its documented prerequisites when within
the requested scope. Report requirement IDs, baseline revision, reused/new bindings, remaining work, and actual
results. A dry run is discovery evidence only. Do not expand scenarios, implement product behavior, alter
requirements or runner semantics, regenerate the historical ledger, commit implicitly, or write to GitHub.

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
