# Verification principles

PathAble's verification principles are shared across its repositories and live in the
[`pathable-engineering` plugin](https://github.com/PathableAI-org/agent-plugins/tree/main/plugins/pathable-engineering),
which this repository enables in `.claude/settings.json`:

- the [`verification-principles` skill](https://github.com/PathableAI-org/agent-plugins/blob/main/plugins/pathable-engineering/skills/verification-principles/SKILL.md)
  holds the reasoning: the product definition, conformance and implementation evidence, what makes a check worth
  trusting, runtime signals, the promise only growing, and verifying a change by risk;
- the `plan-verification` skill applies it when planning a change's evidence;
- the `review-evidence` skill applies it when writing or reviewing tests and a pull request's evidence.

Read them there. This page records only how Pre-ETS applies them. Where the shared principles and a Pre-ETS owner
document differ, the owner document governs here, and the difference is a question for a person: a gap to close or
a decision to record.

## How Pre-ETS applies the principles

- **Governance.** The [constitution](../../.specify/memory/constitution.md) governs, in particular
  [Principle V](../../.specify/memory/constitution.md#v-meaningful-behavioral-tests) (feature verification and
  module-contract evidence) and
  [Principle VI](../../.specify/memory/constitution.md#vi-simplicity-and-verifiable-quality).
- **Owners.** [Durable requirements](../requirements/README.md) owns the form of a requirement and its Verification
  Plan, and routes operator needs to [operations expectations](../operations/README.md). [Testing as evidence](testing/README.md) owns how to choose and judge a test.
  [The verification harness](verification-harness.md) owns claims, evidence channels and the verification loop.
- **Evidence substitution.** When implementation evidence stands in for conformance evidence, the person's decision
  is recorded as an "Evidence substitution" in the pull request's Decisions for the reviewer.
- **Runtime signals.** Whether a part of a requirement has a runtime signal is stated in the operations expectations
  that serve it, or, until a follow-up moves it, in the requirement's existing Observability section
  ([Operator needs](../requirements/README.md#operator-needs)). [Observability](../observability.md#data-classes) owns which facts may be emitted.
- **The promise only grows.** Weakening or removing a gating check without an approved requirement change is a
  suppression under [No check suppressions](../../AGENTS.md#no-check-suppressions).
- **Release record.** Durable requirements decides when a generated release record is introduced. Until then the
  shared principle states the direction, not the timing.
- **Independent judgment.** [Orchestration](orchestration.md) sets which independent reviewers and verifiers run for
  a task.
