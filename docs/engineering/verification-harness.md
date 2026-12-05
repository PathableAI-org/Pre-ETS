# Verification harness

This guide describes how a task's claims decide what runtime telemetry the product emits. It also describes how the
`verifier` subagent uses that telemetry to check the local head before the pull request opens. The rules the agents
follow while observing a head, from the evidence channels to the verifier's reply, are in the agent-only
[`.agents/verification-harness.md`](../../.agents/verification-harness.md); this guide explains them for people. [Orchestration](orchestration.md) owns when the verifier runs and
the round. [Git and pull request workflow](git-workflow.md#risk) owns risk and [branches](git-workflow.md#branches). [Testing as evidence](testing/README.md)
owns how evidence is chosen and judged. [Observability](../observability.md) owns the telemetry runtime and conventions.

A harness here means the instrumentation, fixtures, and procedures that let an agent see what the running
application did. Telemetry is designed in for verification rather than added afterwards.

## Telemetry follows verification

Each phase adds one layer. A loop task outside Spec Kit has no phases: its telemetry contract rows come from the plan, or from the task's
approved [claims](#claims), as the [constitution](../../.specify/memory/constitution.md) sets.

| Phase            | Artifact                 | Adds                                                                                                       |
| ---------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Specification    | `verification.md`        | For each claim, the observation that distinguishes it from its violation, and the evidence channel         |
| Engineering plan | `contracts/telemetry.md` | For each telemetry-channel observation, the span, log, or metric, its attributes, and the verifier's query |
| Engineering plan | `plan.md` slices         | Which slice implements which contracts, instrumentation, and claims                                        |
| Implementation   | Code and `quickstart.md` | The instrumentation itself, and summarized verification results                                            |

The specification names facts, not spans. "The authoritative deadline before and after Continue" is an observation.
"`SessionService.refreshForTenant` sets `preets.session.deadline_ms`" is a telemetry contract row.

Evidence channels are server telemetry, browser telemetry, browser interaction, assistive technology, module tests,
requirements BDD and commands, each defined in the agent harness's
[Evidence channels](../../.agents/verification-harness.md#evidence-channels). The command channel is the one for what
tooling does: it needs no services, app, tenant or credentials.

Pick the channel that can actually observe the fact. Telemetry does not replace browser interaction for what a
person perceives, and it does not replace module tests for durable regressions.

### What goes in telemetry

When a claim's approved evidence channel is server or browser telemetry, the telemetry contract
puts the runtime fact it needs in a span, log, or metric. Facts observed through browser interaction, assistive
technology, module tests, or requirements BDD need no committed telemetry. Typical facts are an operation's outcome,
the decision a policy made, a deadline or policy value, which tenant alias was bound, and the causal order of
operations in one journey.

A fact that falls in a forbidden data class in [Observability](../observability.md#verification-telemetry-conventions)
is never emitted. The telemetry contract says how that fact is verified instead.

Instrumentation named in an approved telemetry contract is product code. Commit it with the slice that implements
the behavior. Durable tests still do not assert spans, logs, or attributes. The verifier observes them.

## Verification by risk

The [risk matrix](git-workflow.md#risk) scales what verification needs, and
[Required reviewers](git-workflow.md#required-reviewers) says when the verifier runs. The row sets the minimum.

| Risk                                 | Claims and `verification.md`                                                                                                                                                                                                          | Verifier                                                                                                                                                                                                                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Loop task that requires the verifier | The task's [approved claims](#claims): numbered claims, each with its observation and channel, one per irreversible change, and the manual procedure for a feature or for tooling that adds or changes what a command or script does. | One reply on the local head before the pull request opens, through [the verification loop](#the-verification-loop). Every claim must be `established` (or covered by an approved limitation: see below) and every approved telemetry row `present`, with no forbidden data observed. |
| No behavior                          | None                                                                                                                                                                                                                                  | None. Normal CI and the checks the pull request names.                                                                                                                                                                                                                               |

Loop tasks that do not require the verifier use the check step and the other reviewers only, and need no claims beyond the
manual procedure for a feature. Tooling that adds or changes what a command or script does is behavior and needs that
procedure, whose steps are commands observed through the Command channel; a checker runs it and no verifier is needed.
A refactor of tooling that changes no command's behavior needs none.

For a task that carries [approved items](../../.agents/skills/orchestrate/task-file.md#task-properties), the approved claims and the manual
procedure are the parts and sections assigned to that task. A `not established` or `blocked` result passes only with a
limitation already approved for that claim on that task; every other claim must be `established`. A Spec Kit slice
takes its parts, sections and limitations as [implementation slices](spec-kit-features.md#implementation-slices) sets.
[Required reviewers](git-workflow.md#required-reviewers) describes when the verifier runs.

## Claims

A claim is a statement about the running application that one observation can establish or violate. Claims are numbered
`V-001`, `V-002`, and so on. Each has:

- the **observation** that distinguishes the claim from its violation
- the **evidence channel** from [Telemetry follows verification](#telemetry-follows-verification)

Every irreversible change gets one more claim, for example a migration run against seeded data and checked, or an
exporter observed sending only allowed attributes. A feature, and tooling that adds or changes what a command or script does, also has a manual procedure: the steps and expected
observations an agent can execute, as [Principle V](../../.specify/memory/constitution.md) requires. An ID keeps its
claim once a reply uses it; a new claim takes the next number.

The lead drafts the claims from the task's acceptance criteria, and the person approves them once, before
implementation. The approved claims are recorded in the [task file](../../.agents/skills/orchestrate/task-file.md), which the pull request
body carries after push. [The orchestrate skill's Claims](../../.agents/skills/orchestrate/task-file.md#claims) owns when a task needs them.

## The verification loop

The lead runs one instance of the committed head, on the shared local observability stack and in host mode, so the
verifier and the UX reviewer each observe it as their own synthetic tenant and user. The verifier drives each claim's
steps with its own trace context, so it can tell its evidence from other traffic, queries the telemetry, and replies
with one result per claim: `established`, `violated`, `not established` or `blocked`. A visual claim also gets a private
screenshots page, checked for forbidden data first. The settings and rules are in the agent harness:

### Environment

[Environment](../../.agents/verification-harness.md#environment): the instance's settings, tenants, users and ports.

### Observation

[Observation](../../.agents/verification-harness.md#observation): how the verifier attributes and queries evidence.

### Reply

[Reply](../../.agents/verification-harness.md#reply): the results and what the reply carries.

### Screenshots

[Screenshots](../../.agents/verification-harness.md#screenshots): the forbidden-data check before publishing.

## Requirements BDD runs

The full requirements suite spends over half an hour waiting in real time for session deadlines, so the loop runs only
the scenarios that bear on the task, and the full suite runs nightly on `main`. Who runs which scenarios, and when, is
in the agent harness's [Requirements BDD runs](../../.agents/verification-harness.md#requirements-bdd-runs).

## Known limits

The harness cannot yet observe everything; claims that need a real tenant login, the absence of browser telemetry and
assistive-technology announcements are among its limits, listed in the agent harness's
[Known limits](../../.agents/verification-harness.md#known-limits).
