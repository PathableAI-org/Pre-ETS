# Requirements-backed BDD

This guide is for people. Agents follow the requirements BDD skills: the
[conventions](../../../.agents/skills/requirements-bdd-author/SKILL.md#conventions) in
[`requirements-bdd-author`](../../../.agents/skills/requirements-bdd-author/SKILL.md), with
[`requirements-bdd-review`](../../../.agents/skills/requirements-bdd-review/SKILL.md) and
[`requirements-bdd-scaffold`](../../../.agents/skills/requirements-bdd-scaffold/SKILL.md). When this guide and those
disagree, they win.

## What requirements BDD is

Requirements BDD is bounded evidence for the product and system promises in the
[durable requirements](../../requirements/README.md). Each scenario states, in Gherkin, part of what a requirement
already promises, and runs it against the real Next application over HTTP and in Chromium. A scenario expresses a
requirement's meaning; it never creates an obligation the requirement does not hold. [Testing as evidence](README.md)
explains how Pre-ETS chooses evidence in general, and the [BDD command guide](../../../features/README.md) says how the
scenarios run.

## Why the requirement on the default branch is the source

A scenario's assertions are only as good as the promise behind them. A requirement that exists only on a pull request
branch has not been accepted yet, so it cannot justify a new assertion: the requirement change merges first, and the
scenarios that depend on it follow. Specs, current code, issue descriptions and reviewer suggestions are useful context,
but none of them is the promise. This keeps the evidence from quietly deciding product behavior that nobody approved.

Reading the default branch's copy is a prerequisite for authoring, not a lifecycle gate. It never marks a requirement
accepted or verified; the [requirements guide](../../requirements/README.md) owns that lifecycle.

## Why scenarios carry tags

A new scenario carries, directly or from its feature, a tag for each spec claim it protects, and the claim names the
requirement it serves. Older scenarios still carry a tag for each requirement they provide evidence for, until they are
moved. Either way a reader can move between a promise and the scenarios that support it without a separate inventory to
keep in step. A tag records traceability, not complete verification: one scenario can support part of a promise and say
nothing about the rest.

For each scenario, the useful questions are which conditions it needs, which outcome it shows, and which violation its
assertions would catch. Every product assertion has to trace to the cited claim, or to the statement, acceptance
criteria or design constraints of a requirement the scenario still cites. Incidental page content, private
implementation choices and setup mechanics do not become promises merely because they exist today. More scenarios or
example rows earn their place by adding distinct evidence for a condition or failure mode, not by filling a happy, edge
and error matrix.

## Why the steps are reviewed with the Gherkin

A scenario reads as its steps' names, but its evidence is what the step code does. A step named for one outcome can
assert another, and a shared helper can hide an assertion every caller inherits. So a review reads the bindings and
helpers in the context of their callers, and keeps product assertions in steps rather than in fixtures or hooks. The
[step guidance](../../../tests/bdd/steps/README.md) describes which boundary the steps observe.

## Why partial slices are allowed

A scenario that cites a requirement can establish part of it. Marking the feature `@partial`, and naming in its
description what it shows and what remains, lets that slice merge as honest evidence instead of waiting for the whole
requirement. `@partial` describes the evidence's scope only: the scenarios still run and pass like any others. It is
also separate from the requirement's own verification status. The tag comes off only when the feature's scenarios and
steps establish everything their tags reference, and removing it does not, by itself, show reviewed runtime
verification.

## Example: tenant-selected login initiation

The [login initiation feature](../../../tests/bdd/requirements/tenant-context.feature) is a partial slice of the
[tenant-selection requirement](../../requirements/tenant/PREETS-TENANT-003.md). Its scenarios request `/auth/login`, one
authentication flow that consumes tenant configuration, and observe which tenant's identity provider the response
redirects to:

```gherkin
@partial
@preets-tenant-003
@preets-session-002
Feature: Tenant-selected authentication initiation
  Login preparation consumes the selected tenant in host and static modes.
  These scenarios do not establish authenticated tenant binding or all other
  tenant-dependent consumers; root's session redirect is not tenant evidence.

  Scenario: Host-mode login keeps interleaved tenant integrations distinct
    Given production tenant sites for Springfield and Shelbyville
    And host resolution uses base hostname "localhost"
    When a visitor requests "/auth/login" at "springfield.localhost:3000"
    Then initiation uses the independently configured "springfield" tenant
    When a visitor requests "/auth/login" at "shelbyville.localhost:3000"
    Then initiation uses the independently configured "shelbyville" tenant
    When a visitor requests "/auth/login" at "springfield.localhost:3000"
    Then initiation uses the independently configured "springfield" tenant
```

The redirect to the selected tenant's own provider and client is evidence that this flow selects and uses that tenant.
It does not show tenant binding in authenticated requests or every other tenant-dependent consumer, which is why the
feature keeps `@partial` and names the gap. A successful response alone would not be evidence either: under the default
protection boundary of [PREETS-SESSION-001](../../requirements/session/PREETS-SESSION-001.md) an unauthenticated request
for the root document delegates to login whichever tenant was selected, so the description excludes it.

Adding "the login page displays the tenant name" would impose a presentation obligation the requirement does not hold,
and hiding that assertion inside the initiation step would impose the same unsupported promise. If showing the tenant's
name seems desirable, it is a requirement gap to raise, not an assertion to add.

## Where the conventions live

The requirements BDD skills hold the conventions and the work:

- [`requirements-bdd-author`](../../../.agents/skills/requirements-bdd-author/SKILL.md) authors bounded scenarios, and
  its [conventions](../../../.agents/skills/requirements-bdd-author/SKILL.md#conventions) section holds the
  default-branch baseline, the tag format and the `@partial` rules;
- [`requirements-bdd-scaffold`](../../../.agents/skills/requirements-bdd-scaffold/SKILL.md) reuses steps and scaffolds
  missing bindings;
- [`requirements-bdd-review`](../../../.agents/skills/requirements-bdd-review/SKILL.md) reviews scenarios and step
  evidence without editing by default.
