# Verification harness

This guide is for people. Agents follow the agent harness, [`.agents/verification-harness.md`](../../.agents/verification-harness.md),
and the verifier's [addendum](../../.agents/roles/verifier.md). When this guide and those disagree, they win.

A harness here means the instrumentation, fixtures and procedures that let an agent see what the running application
did. The verifier is a subagent that drives a running instance of a task's head and checks each of the task's claims
against what it observes. This guide explains two choices behind it: why telemetry follows verification, and why
verification scales with risk. The evidence channels, the environment, the telemetry conventions, the allowed data
classes and the verifier's reply are facts of the agent harness.

## Why telemetry follows verification

Telemetry is designed in for verification rather than added afterwards. A task's claims come first: each says what one
observation of the running application will show, such as the authoritative deadline before and after a session is
extended. When the only channel that can see that fact is the application's own telemetry, the task's plan names the
span, log or metric that carries it, and the code adds that instrumentation as product code in the same change.

Starting from the claim keeps telemetry honest in three ways:

- **It exists for a reason.** Each signal answers a question someone needed answered, so the product does not collect
  facts nobody reads.
- **It names facts, not implementation.** A claim speaks of an outcome or a decision, not of a function or attribute
  name, so it stays true when the code is refactored.
- **It stays safe.** Some facts may never be emitted, because of the data they would carry. Deciding the signal while
  planning the claim means the plan says how such a fact is verified instead, before any code could leak it.

Telemetry is not the only channel. What a person perceives is observed in the browser, durable regressions are caught
by module tests, and what tooling does is observed by running its commands. The verifier uses the channel that can
actually see the fact, and durable tests never assert on telemetry: observing it is the verifier's job.

## Why verification scales with risk

A verifier that drives a running head is the most expensive evidence the loop produces, and the most convincing.
Spending it on every change would slow down changes that a revert can undo, while skipping it would let a one-way or
widely felt mistake merge on static review alone. So the task's risk decides: a change that cannot be reverted, that
reaches every user or tenant, that touches personal or health data, or that serves a security or regulatory
requirement carries numbered claims the verifier must establish on the head it approves. A change with behavior but
lower risk is covered by the checks, the reviewers and, for a feature or a tooling change, a procedure an agent runs.
A change with no behavior needs only the checks. The orchestrate skill's
[risk reference](../../.agents/skills/orchestrate/risk.md) sets where each line falls.

The claims are agreed with the person before anything is built, so "verified" means verified against what the person
asked for, not against what the code happened to do.
