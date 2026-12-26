# Testing as evidence

This guide is for people. Agents follow the `pathable-engineering` plugin's evidence skills
([`plan-verification`][plan-verification], [`review-evidence`][review-evidence] and
[`property-testing`][property-testing], with the reasoning in [`verification-principles`][verification-principles]),
the requirements guide's [evidence rules](../../requirements/README.md#evidence-ownership-and-traceability) and the agent
[verification harness](../../../.agents/verification-harness.md). When this guide and those disagree, they win.

Pre-ETS treats a test as evidence for a claim someone depends on, not as a box ticked because code exists. This guide
explains that idea and why the repository works this way.

## From a consumer to evidence

Planning evidence follows one chain:

**Consumer → claim → possible violation → evidence → limitations**

Someone depends on an expectation: a user, another module, an operator. The claim states it. The violation is the way
it could meaningfully break. The evidence is whatever would notice that break, and the limitations are what the
evidence leaves unshown. Starting from the consumer keeps attention on outcomes that matter rather than on the code's
shape.

Take a session's absolute expiry. Qualifying activity must not extend it. The consumer is the code that enforces
session policy; the violation is activity stretching the maximum lifetime; a property test can compare the expiry
before and after the transformation. That evidence says nothing by itself about whether Redis stores the result or the
browser enforces access, and naming that is part of the evidence.

Conditions matter as much as outcomes. "Activity cannot revive an expired session" belongs to the operation that
checks validity and updates stored state, not to every helper that touches an activity timestamp. Missing records,
anonymous sessions and authenticated sessions can follow different rules.

A test is useful when it would fail for a meaningful violation of its claim. Passing supports the claim only within the
inputs, dependencies, observations and assumptions it exercised. Neither examples nor a finite run of a property test
is a proof.

## Why meaning comes before coverage

Coverage can point to unexplored code. It cannot say whether the assertions protect tenant isolation, expiry, or a
user's ability to recover access: every line can run under weak assertions and leave all three unprotected. A function,
branch or layer creates no testing obligation merely by existing.

So the aim is the strongest useful claim at the highest boundary where it can be tested economically. A module's public
service is often that boundary. Narrower tests earn their place when they add distinct evidence or help localize a
failure, and broader checks when composition, real infrastructure or a user's experience brings an uncertainty of its
own. Assertions that state an outcome, such as "the user regains access", survive a rewrite; assertions about a button's
DOM ancestry or the messaging API used do not.

## Different boundaries make different claims

Each boundary can support some claims and not others. These examples show the kind of choice involved, not a suite
every change needs. The [session lifetime](../../spec/session_lifetime/README.md) and
[tenant resolution](../../spec/tenant_resolution/README.md) specs state the contracts behind them.

| Consumer and claim                                                | Meaningful violation                                              | Suitable evidence                                                           | What it does not establish                                        |
| ----------------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Session policy: activity preserves absolute expiry                | Activity extends maximum access lifetime                          | A property over the session transformation, plus explicit deadline examples | Stored updates, concurrent requests, or browser behavior          |
| Tenant: requests cannot use another tenant's session              | A session for one host grants access on another                   | Tenant resolution checks and real HTTP isolation scenarios                  | Every deployment proxy or host configuration                      |
| HTTP consumer: invalid access receives the documented outcome     | A protected request succeeds or returns the wrong redirect/status | Actual responses at the HTTP boundary                                       | What the user sees or whether recovery works                      |
| Session store: expiration remains authoritative during renewal    | Late or racing activity restores ended access                     | Integration checks of the Redis adapter, including renewal/clear ordering   | Correctness of every Redis operation or real browser coordination |
| User: inactivity ends protected access and offers usable recovery | Protected content remains usable, or keyboard recovery fails      | Focused browser outcomes; requirements BDD for real-provider user journeys  | General draft persistence or every identity-provider failure      |

Session tests against Redis say nothing about durable business records; the backend guidance on
[session state and domain persistence](../../../packages/backend/AGENTS.md#session-state-and-domain-persistence) draws
that line.

The words describe different things. Property testing is how cases are generated and checked. Unit, integration and
end-to-end name execution boundaries: a property can run against a pure function or a real adapter. BDD is a way to
discover and express behavior; writing a Gherkin scenario does not decide that it runs through a browser.

| Boundary              | What it can establish                                                                |
| --------------------- | ------------------------------------------------------------------------------------ |
| Public service        | What another module can rely on: public outcomes in a supplied environment           |
| Pure transformation   | A mathematical or structural invariant                                               |
| Framework integration | Whether Next invokes and interprets application Effects correctly                    |
| Application workflow  | Whether a user can accomplish a workflow, or whether a cross-feature guarantee holds |

This is a hierarchy of claims, not a test pyramid to fill. Repeating a module's whole behavior matrix at the framework
boundary, or a service property against private helpers, adds cost without adding evidence.

## Why tests start at the public service

Another module depends on a capability and the outcomes it can observe, not on private helpers. A public-service
scenario supplies the world that capability runs in, its configuration, dependencies and starting state, then calls the
real service and looks at what comes back: returned values, public failures and the state changes the contract
promises. In the Effect workspaces that world is a set of Layers. Replacing the service under test with a canned one,
or asserting which helper it called, would test the double instead of the contract. Clocks, file systems and other
platform capabilities can be deterministic in a test because the module depends on them; that supplies the module's
world and says nothing about the real platform. The [Effect guidance](../effect-guidance.md#design-modules-from-the-consumer-inward)
explains why modules are designed from the consumer inward in the first place.

## When a property test is worth writing

A property states a rule that must hold for every input in a space, or for every sequence of operations, and lets the
tool generate the cases. It is worth writing when the claim really is that broad and examples would sample it thinly:
parsing and normalizing input, a transformation with an invariant such as an expiry that never grows, or a stateful
component whose contract must hold under any order of events. Examples still have a place beside it, to name a
deliberate edge rule or keep a regression visible. When the claim is one named decision, an example says it more
plainly than a generator.

The plugin's [`property-testing`][property-testing] skill holds how to find a property, generate inputs and check that
the generated tests mean something. Today property tests cover these modules, through `@fast-check/vitest`:

- in frontend-services: authentication entry (login and callback), tenant alias resolution, the protection proxy and
  session coordination;
- in the Next app: the browser's session coordination feature (the activity window and how activity is communicated
  between tabs, known expiration and the warning period).

## Why tests name the claim they protect

A test names the spec claim it would fail for, and the claim names the requirement or operations expectation it serves.
A reader can follow that chain from a promise to its evidence and back. A test does not name the requirement itself,
because a requirement often makes several promises and a test rarely shows them all, while a claim is narrow enough for
a test to fail for it. The planning file's [Tests](../../../.agents/planning.md#tests) section holds the format.

Many tests were written before the specs and still name a requirement. They are moved one at a time. Where a requirement
promises something no claim states, the move finds a gap in the spec, which a person settles. Evidence outside the
automated tests, such as a manual accessibility review, goes on naming the requirement, as the requirements guide's
[evidence ownership and traceability](../../requirements/README.md#evidence-ownership-and-traceability) section says.

## Where the evidence runs

Each workspace runs its own tests, and its `AGENTS.md` names the commands: [frontend](../../../packages/frontend/AGENTS.md),
[frontend-services](../../../packages/frontend-services/AGENTS.md), [domain](../../../packages/domain/AGENTS.md) and
[backend](../../../packages/backend/AGENTS.md). The suites differ in what they can show:

- frontend-services holds the Effect service evidence. Its session scenarios run the production Lua script against a
  real Redis, injecting only replies and failures; its integration suites add authentication, coordination,
  protection, eviction and Redis-outage cases against a real Redis;
- the Next app's unit tests cover browser-side behavior such as session coordination;
- the domain tests cover record shape, not authorization or persistence;
- the backend tests cover import-safe startup, liveness and shutdown, and the local visit write: its input and origin
  checks, its failure responses, and a stored visit in a local Postgres.

Requirements BDD is the end-to-end boundary: scenarios exercise the real Next application over HTTP and in Chromium,
including real-provider journeys in nightly CI. [Requirements-backed BDD](requirements-bdd.md) explains it, and the
[BDD command guide](../../../features/README.md) says how it runs.

## Why telemetry is observed, not tested

Telemetry shows what the application did, so it is evidence, but it is observed rather than asserted in a durable test.
A test that pins a log message or a span attribute breaks whenever the instrumentation is improved, and protects nothing
a user or operator relies on. Instead, a verification agent or a person reads the exported records of a real run and
reports what it saw and its limits. The agent [verification harness](../../../.agents/verification-harness.md) holds how
claims decide what telemetry exists and how a verifier observes it, and the [`review-evidence`][review-evidence] skill
holds the rule against durable telemetry tests.

A test run can export telemetry too, so a person can see what the code did during it. That is observation and adds no
assertion. Its details live beside the code: the [`test:telemetry` script](../../../scripts/test-telemetry.ts) for
how a run is marked and selected, the frontend-services [test telemetry helper](../../../packages/frontend-services/tests/helpers/telemetry.ts)
for which tests export and why a faked clock moves their timestamps, the [BDD command guide](../../../features/README.md)
for scenario runs, and the telemetry comments in [`packages/frontend/.env.example`](../../../packages/frontend/.env.example)
for the settings.

## Why only some tests are kept

A durable test protects an expectation that future implementations must keep. A temporary experiment, characterizing
unfamiliar code, probing a library or checking an intermediate refactor, can be useful while building without earning
permanent maintenance. Keeping a test therefore means naming the continuing claim and the distinct evidence it adds.
When tests are consolidated, each obligation keeps named evidence; when an expectation changes, the requirement change
explains it. Weakening an assertion or excluding awkward generated inputs to make an implementation pass would turn the
evidence into a record of the implementation instead.

## Reviewing a test

A review asks whether the evidence supports its claim: whether it is traced, survives a rewrite, can fail, observes the
intended outcome at the right boundary, is stable, and is worth keeping. The [`review-evidence`][review-evidence] skill
holds those questions, including why end-to-end tests locate elements by accessible roles and names. Requirements BDD
adds its own conventions, which [Requirements-backed BDD](requirements-bdd.md) explains.

[plan-verification]: https://github.com/PathableAI-org/agent-plugins/blob/main/plugins/pathable-engineering/skills/plan-verification/SKILL.md
[property-testing]: https://github.com/PathableAI-org/agent-plugins/blob/main/plugins/pathable-engineering/skills/property-testing/SKILL.md
[review-evidence]: https://github.com/PathableAI-org/agent-plugins/blob/main/plugins/pathable-engineering/skills/review-evidence/SKILL.md
[verification-principles]: https://github.com/PathableAI-org/agent-plugins/blob/main/plugins/pathable-engineering/skills/verification-principles/SKILL.md
