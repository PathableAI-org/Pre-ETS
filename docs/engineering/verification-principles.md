# Verification principles

This guide is for people. Agents follow the `pathable-engineering` plugin's
[`verification-principles` skill](https://github.com/PathableAI-org/agent-plugins/blob/main/plugins/pathable-engineering/skills/verification-principles/SKILL.md),
which applies through its `plan-verification` and `review-evidence` skills, and the Pre-ETS owners this guide links.
When this guide and those disagree, they win.

PathAble's verification principles are shared across its repositories: the product definition, conformance and
implementation evidence, what makes a check worth trusting, runtime signals, the promise only growing, and verifying a
change by risk. The plugin holds the reasoning; read it there. This guide explains how Pre-ETS applies it.

## How Pre-ETS applies the principles

- **The product definition.** The [durable requirements](../requirements/README.md) say what a user, client or auditor
  can expect, the [specs](../spec/README.md) define the system's technical behavior, and the
  [operations expectations](../operations/README.md) say what the people who run the system rely on. Each requirement
  carries its own verification plan.
- **Evidence by risk.** Each task's risk decides which reviewers run and whether a verifier must observe the running
  head, so evidence grows where a mistake would cost most. The orchestrate skill's
  [risk reference](../../.agents/skills/orchestrate/risk.md) holds the matrix, and
  [the verification harness](verification-harness.md) explains why verification scales with it.
- **Evidence substitution.** When implementation evidence stands in for conformance evidence, that is a person's
  decision, and the pull request names it for the approver under its decisions for the reviewer.
- **Runtime signals.** Whether part of a requirement has a runtime signal is stated in the operations expectations
  that serve it. The [agent harness](../../.agents/verification-harness.md#data-classes) sets which facts may be
  emitted at all.
- **The promise only grows.** Weakening or removing a gating check without an approved requirement change is a
  suppression, which [the repository guidance](../../AGENTS.md#no-check-suppressions) forbids agents to make.
- **Independent judgment.** Reviewers and verifiers run in clean contexts, never seeing the author's description of
  the change. [Orchestration](orchestration.md) explains why.
