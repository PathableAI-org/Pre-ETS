# Testing as evidence

This guide helps humans and agents choose tests for Pre-ETS. Start with the expectation someone depends on,
then choose evidence that could reveal a meaningful violation. The shared `verification-principles` skill explains
the reasoning behind this guide: the product's definition, conformance and implementation evidence, and runtime signals.
[Verification principles](../verification-principles.md) links to it and records how Pre-ETS applies it. For a practical introduction to generated tests,
read [Property-based testing with fast-check](property-based-testing.md).
For requirements scenarios, steps, and supporting helpers, also read
[Requirements-backed BDD](requirements-bdd.md) for main-branch sources, semantic scope, requirement tags, and `@partial`.

## From a consumer to evidence

Use this sequence when planning a change:

**Consumer → claim → possible violation → evidence → limitations**

An invariant is an expectation that remains true under stated conditions. For example, qualifying activity
must preserve a session's absolute expiry. The consumer is the session policy enforcement code; the violation
is activity extending the maximum lifetime; a property test can compare expiry before and after the transformation.
That evidence says nothing by itself about whether Redis stores the result correctly or the browser enforces access.

State the conditions as carefully as the outcome. “Activity cannot revive an expired session” belongs to the
operation that checks validity and updates stored state. It is not a promise made by every helper that touches
activity timestamps. Missing records, anonymous sessions, and authenticated sessions can have different rules.

A test is useful when it would fail for a meaningful violation of its claim. Passing supports that claim only
within the exercised inputs, dependencies, observations, and assumptions. Neither examples nor ordinary finite
property-test runs constitute a mathematical proof.

## Meaning before coverage

Coverage can point to unexplored code. It cannot tell us whether assertions protect tenant isolation, expiration,
or a user's ability to recover access. Executing every line with weak assertions can leave all three unprotected.
A function, class, branch, or architectural layer does not create a testing obligation merely by existing.

Make the strongest useful claim at the highest meaningful boundary where it can be tested economically.
For a module contract, prefer its public service when that boundary can establish the claim directly. Use narrower
helper tests when they add distinct evidence or useful failure localization, rather than choosing private functions
only because they are smaller. Add broader checks when composition, real infrastructure, or a user's experience
introduces a distinct uncertainty. Tests at different layers can still repeat the same observation.

Prefer semantic assertions that survive an implementation change. A recovery test should establish that a user
can regain access through the intended interaction. The presence of a button, a particular DOM ancestry, or the
use of a particular messaging API does not establish that outcome. Follow the
[constitution's meaningful behavioral testing rules](../../../.specify/memory/constitution.md#v-meaningful-behavioral-tests).

## Choose a boundary for the claim

These are examples of evidence to select, not a mandatory suite for every change or a claim that every obligation
is already covered. Read the [session contract](../../session-state.md), [tenant contract](../../multi-tenancy.md),
and current tests before deciding what is missing.

| Consumer and claim                                                | Meaningful violation                                              | Suitable evidence                                                           | What it does not establish                                        |
| ----------------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Session policy: activity preserves absolute expiry                | Activity extends maximum access lifetime                          | A property over the session transformation, plus explicit deadline examples | Stored updates, concurrent requests, or browser behavior          |
| Tenant: requests cannot use another tenant's session              | A session for one host grants access on another                   | Tenant resolution checks and real HTTP isolation scenarios                  | Every deployment proxy or host configuration                      |
| HTTP consumer: invalid access receives the documented outcome     | A protected request succeeds or returns the wrong redirect/status | Actual responses at the HTTP boundary                                       | What the user sees or whether recovery works                      |
| Session store: expiration remains authoritative during renewal    | Late or racing activity restores ended access                     | Integration checks of our Redis adapter, including renewal/clear ordering   | Correctness of every Redis operation or real browser coordination |
| User: inactivity ends protected access and offers usable recovery | Protected content remains usable, or keyboard recovery fails      | Focused browser outcomes; requirements BDD for real-provider user journeys  | General draft persistence or every identity-provider failure      |

Process ownership follows
[Principle II](../../../.specify/memory/constitution.md#ii-explicit-ownership-and-authoritative-data). Session Redis
tests are not evidence of durable business-record storage; see [domain persistence](../../domain-persistence.md).

Property testing describes how cases are generated and checked. Unit, integration, and end-to-end describe
execution boundaries: a property can run against a pure function or a real adapter. BDD is a way to discover and
express behavior. Writing a Gherkin scenario does not decide whether it should execute through a browser.

## Public-service scenarios

Start with the capability another module needs and the observable outcomes it can rely on. A scenario supplies
the environment in which that capability operates: configuration, dependencies, and relevant starting state.
In Effect, this often means assembling a particular Layer graph in a Vitest test.

Provide the real service implementation under test with the scenario's dependencies, obtain the service from
Effect context, and call its public operations. Assert returned values, public failures, and observable state
changes where they are part of the contract. Do not replace the service under test with a canned implementation
or assert which private helper it called. See [module design guidance](../effect-guidance.md#design-modules-from-the-consumer-inward).

Filesystem, path, clock, and other platform capabilities can have deterministic test implementations when the
module genuinely depends on them. Supply the module's world rather than mocking its internals. These tests need
not exhaustively verify the supplied platform, and they do not establish the semantics of a real filesystem,
Redis adapter, or network integration.

A static-tenant scenario can contain a property that accepted host inputs do not change the configured alias.
A host-based scenario can contain generated tenant-label cases and concrete examples for deliberate edge rules.
Properties describe broad input spaces; examples communicate named decisions. Both can exercise the same public
service. The [property guide](property-based-testing.md#properties-at-the-public-service-boundary) illustrates this
without introducing a new tenant contract.

## Different boundaries make different claims

| Boundary              | Claim and appropriate evidence                                                                                                                |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Public service        | What another module can rely on: scenario Layers, public outcomes, and properties where useful.                                               |
| Pure transformation   | A mathematical or structural invariant: direct properties when they add evidence or useful failure localization.                              |
| Framework integration | Whether Next invokes and interprets application Effects correctly: focused checks of input and response/error mapping.                        |
| Application workflow  | Whether a user can accomplish a workflow or a cross-feature guarantee holds: application, HTTP, or browser evidence as required by the claim. |

This is a hierarchy of semantic claims, not a required test pyramid. Avoid repeating the module's full behavior
matrix at the framework boundary or duplicating a service property against private helpers without a distinct reason.

For Effect module-contract scenarios, use the installed `@effect/vitest` `it.effect`
with the real service and scenario Layers. Return an Effect from the test; let the
runner own execution and scope instead of wrapping it in `runPromise`/async tests.
Use `Effect.fnUntraced` for reusable generator helpers and scoped finalizers for owned
temporary resources. Keep mutable test Layers fresh per scenario. Ordinary Vitest
remains appropriate for pure TypeScript/React/framework behavior; no Effect wrapper is
needed merely to satisfy a testing convention. See the local v4 examples routed through
[Effect guidance](../effect-guidance.md#choose-a-focused-local-example).

Use BDD to describe externally meaningful
application behavior observed through the running application (HTTP responses and Playwright for browser
presentation). Requirements BDD scenarios under [`tests/bdd/requirements/`](../../../tests/bdd/requirements/) are the
end-to-end boundary: they exercise the real Next application through HTTP and Chromium, including real-Keycloak
provider journeys via nightly CI. Keep Vitest unit tests and BDD scenarios separate.

## Requirement references in module tests

Module and integration tests written as evidence for a requirement name its ID in the enclosing `describe`
title, after the readable name: `describe("SessionService tenant admission [PREETS-SESSION-005]", ...)`.
List every ID the block's tests collectively support. The reference records which requirement the evidence
serves; it does not claim the block establishes that whole requirement, and the evidence remains bounded by
its boundary and doubles. Tests that protect internal or tooling expectations need no reference. New references
are proposals until a human approves them in review, as described in
[evidence ownership](../../requirements/README.md#evidence-ownership-and-traceability).

## Existing suites and execution references

Run commands from the repository root. Use the linked guides for infrastructure, isolation, and cleanup requirements.

| Suite                    | Entry point                                                | Evidence and execution reference                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Frontend Vitest          | `pnpm --filter @pathableai/pre-ets-frontend test:unit`     | [Workspace script](../../../packages/frontend/package.json), [configuration](../../../packages/frontend/vitest.config.ts), and [tests](../../../packages/frontend/tests/unit); inspect each test's doubles and real dependencies                                                                                                                                                                                                                                                                             |
| Frontend services Vitest | `pnpm --filter @pathableai/pre-ets-frontend-services test` | [Workspace script](../../../packages/frontend-services/package.json), [configuration](../../../packages/frontend-services/vitest.config.ts), and [tests](../../../packages/frontend-services/tests); Effect service evidence lives here. Session scenarios run the production Lua script on Redis at `REDIS_URL` (default `redis://127.0.0.1:6379`; start it with `docker compose up -d --wait redis`) and inject only replies and failures. `test:integration` adds multi-client, race, and eviction suites |
| Domain schema Vitest     | `pnpm --filter @pathableai/pre-ets-domain test`            | [Workspace script](../../../packages/domain/package.json) and [Visit schema tests](../../../packages/domain/tests/visit-schema.test.ts) using `TestSchema`; these cover record shape, not authorization or persistence                                                                                                                                                                                                                                                                                       |
| Backend HTTP smoke       | `pnpm --filter @pathableai/pre-ets-backend test`           | [Workspace script](../../../packages/backend/package.json) builds and runs [Node tests](../../../packages/backend/tests/server.test.mjs) for import-safe startup, port validation, liveness, and listener cleanup; no domain persistence                                                                                                                                                                                                                                                                     |
| Requirements BDD         | `pnpm test:bdd`                                            | Actual HTTP responses and Chromium missing-page presentation from an owned Next process; scenarios under [`tests/bdd/requirements/`](../../../tests/bdd/requirements/)                                                                                                                                                                                                                                                                                                                                       |

[Requirements BDD commands](../../../features/README.md) is the authoritative Cucumber execution guide.
Its dry-run command validates discovery, not runtime behavior. [Step guidance](../../../tests/bdd/steps/README.md)
explains HTTP and browser ownership; the [historical migration ledger](../../../features/TRACEABILITY.md) records retired
Spec Kit dispositions and is not an active runner. The backend HTTP smoke suite does not validate domain behavior or
persistence; do not imply a frontend test validates backend behavior.

## Preserve useful knowledge

### Observe telemetry, do not test it

Runtime telemetry is evidence of application behavior. [The verification harness](../verification-harness.md#what-goes-in-telemetry)
says which claims need committed telemetry and how a verification agent inspects it for each implementation slice.

Telemetry is observed through that verification agent, manual checks, or temporary
agent probes against real application logs and exported OTel data. Record the
exercised revision, environment, requests, observations, and limits. Do not retain
durable tests of log messages, spans, attributes, telemetry payload secrecy, or
exporter wiring, including tests using in-memory loggers/tracers. The probes,
verification reports, and their transcripts do not become a permanent test suite.

To see what the code did during a test run, run the test command through
`pnpm test:telemetry` and query that run's records in the local stack, as
[Telemetry for a test run](../../observability.md#telemetry-for-a-test-run)
describes. That is observation; it adds no assertion. Without the command, a
frontend-services unit or integration test exports nothing, while a requirements
BDD run's owned application still follows the telemetry settings of the shell
and `packages/frontend/.env.local` ([BDD commands](../../../features/README.md)).
In CI, telemetry is off for every run
([Operating modes](../../observability.md#operating-modes)). Through the
command, a requirements BDD run exports its owned application's records. A frontend-services unit or
integration test exports only the programs it runs through a point that provides
the test layer (`testTelemetry` in `tests/helpers/telemetry.ts`): the shared
session world, its file's layer factory, or its mocked runtime. Tests of pure
functions and of configuration decoding export nothing. A record carries the
time of the clock its program runs under: records of a test that runs under
Effect's test clock (`it.effect`), of a program a test gives its own `Clock`, or
of a test that fakes `Date`, which Effect's default clock reads, carry that
clock's time, not the wall clock's, so a time-based search of the local stack
does not find them. With the collector unreachable, a test that fakes `Date`
also makes the exporter print Node's `TimeoutOverflowWarning`, because the
exporter computes its retry deadline from the faked time; results do not change.

Keep durable tests for application outcomes such as configuration rejection,
returned values, HTTP failure mapping, and tenant isolation. Supplying a logger to
silence a scenario's output is fine; assertions about its output belong to manual
verification. Test public module interfaces rather than importing their private
child modules.

### Retain application expectations

A durable test protects an expectation future implementations must continue to satisfy. A temporary experiment
may characterize unfamiliar code, probe a library assumption, or verify an intermediate refactor. Its usefulness
during construction does not automatically justify permanent maintenance.

Before retaining a test, identify the continuing claim and the distinct evidence it contributes. Preserve important
regressions and boundary examples alongside general properties. When consolidating tests, name the surviving
evidence for each obligation; when an expectation changes, explain the requirement change. Do not weaken assertions,
exclude inconvenient generated inputs, or delete failing tests just to make the current implementation pass.

These principles guide ordinary review without an immutable-test mechanism or Spec Kit workflow.
Requirements BDD follows the [main-branch source prerequisite](requirements-bdd.md#start-from-main-branch-requirements).
Existing project requirements still govern changes and validation.

## Background

The repository guides apply the broader ideas in these references to current Pre-ETS contracts and tooling.
Readers do not need access to those discussions to follow this guide.

- [Testing AI Code Practices discussion](https://chatgpt.com/share/6ab67b92-4fd0-83e9-bbe8-7178bbf99dc8)
- [Property testing and engineering design discussion](https://chatgpt.com/share/6ab67b84-d8b8-83e9-b2b7-0120ad615fff)

## Review a proposed test

Use the shared `review-evidence` skill: traced, survives a rewrite, can fail, observes intent, right boundary,
stable, worth keeping. In Pre-ETS, also check:

- E2E locators and assertions follow
  [Principle V](../../../.specify/memory/constitution.md#v-meaningful-behavioral-tests).
- A module test written as evidence for a requirement names its ID as
  [Requirement references in module tests](#requirement-references-in-module-tests) describes, and a new reference
  is proposed for a person's approval.
- A requirements BDD scenario follows [Requirements-backed BDD](requirements-bdd.md), including `@partial`.
- No durable test asserts telemetry ([Observe telemetry, do not test it](#observe-telemetry-do-not-test-it)).
