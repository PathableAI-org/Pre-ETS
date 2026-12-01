# Code review

The code reviewer is a subagent with a clean context, defined in
[`.claude/agents/code-reviewer.md`](../../.claude/agents/code-reviewer.md). The lead starts it on local commits, before
anything is pushed. This document owns its scope and finding format. [Orchestration](orchestration.md) owns when it runs
and the round. It replaces the review session; the rules for stacks opened before the loop are in the
[legacy copy](../../.agents/skills/orchestrate-stack/references/legacy-code-review.md).

Lint, typecheck, and Fallow check what tools can check. The code reviewer covers what they cannot: whether the code's
reasoning holds, whether it follows the ownership rules no tool enforces, and whether its tests would notice a
regression. Its findings are input to the lead and the human review, not approval.

## Scope

The reviewer owns what tools cannot check:

| Category              | What it looks for                                                                                                                                               |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `correctness`         | Races, error and edge paths, state transitions, resource cleanup, and assumptions the code does not check                                                       |
| `module-ownership`    | The [module boundaries](../../AGENTS.md#module-boundaries) rule that Fallow does not enforce: a sibling importing another module's child                        |
| `duplication`         | A helper, constant, or type that repeats one the workspace, or the package it shares with, already has                                                          |
| `readability`         | Names that mislead, abstractions that do not fit the problem, and code a maintainer would misread                                                               |
| `complexity`          | Indirection, configuration, or generality the change does not need ([Principle VI](../../.specify/memory/constitution.md#vi-simplicity-and-verifiable-quality)) |
| `test-meaningfulness` | Tests that would still pass if the behavior they name broke, judged by [Testing as evidence](testing/README.md); this absorbs test-quality review               |
| `contract-drift`      | Signatures or behavior that differ from the approved claims, plan or contracts the task carries, without an approved correction                                 |

It does not repeat lint, typecheck, or Fallow findings, and does not re-verify runtime claims; those belong to the checks
and the verifier. It does not review pre-existing code the change did not touch, unless the change makes an existing
defect reachable.

The task's other concerns have their own reviewers: the [scope reviewer](../../.claude/agents/scope-reviewer.md) and the
security, architecture and UX reviewers, whose scopes
[Orchestration's Reviewer scopes](orchestration.md#reviewer-scopes) sets, and the verifier, which
[the verification harness](verification-harness.md) owns. The code reviewer leaves their findings to them.

## Severity

- `blocking`: a defect that must be fixed before the pull request opens. It would let the change merge with a defect, an
  ownership violation, a test that cannot fail, or unapproved contract drift.
- `advisory`: worth fixing or justifying, and never holds the push.

The security, architecture and UX reviewers use the same severities.

## Findings

Each finding has:

- an ID, such as `C-1`, that it keeps across rounds
- its severity
- `file:line` in the reviewed head
- the defect, in one sentence
- why it matters: the concrete inputs or state and the wrong outcome they produce

The reviewer verifies each finding before it reports it, by reproducing it, running a focused command, or citing the
exact lines the finding depends on, and drops what it cannot confirm. On a repeat round the reply also gives a closure
for each finding from the previous round: `closed`, or `open` with why it is still a defect.

## Rounds

A repeat round reviews only `since..head`, the commits made since the last round, plus the closures of the findings the
lead answered. The lead answers each finding, advisory ones included, with a fix or a written justification. A reviewer
never steps up its model or effort; [Orchestration](orchestration.md#which-roles-step-up) fixes it.

## Escalation

The reviewer escalates to the lead, and through it to the person, instead of continuing the round, when:

- a finding belongs to the specification or plan under the [corrections table](git-workflow.md#corrections)
- a finding is a requirement or delivery-scope discovery
- it does not accept the lead's justification and the lead does not accept the finding

The [stop points](orchestration.md#stop-points) say what the lead does with an escalation.

## Model choice

The reviewer runs on a stronger model than the implementer, as [Models and effort](orchestration.md#models-and-effort)
sets. A different model makes blind spots less correlated with the code's author. Its independence also comes from its
clean context and its input of request fields only: it never sees the lead's description of the change or another
reviewer's findings.

## Open stacks

A stack opened before the subagent loop keeps the review session, with its git notes, gate and self-reviews. Its rules
are in the [legacy copy](../../.agents/skills/orchestrate-stack/references/legacy-code-review.md) and the `code-reviewer`
skill. This guidance retires with `orchestrate-stack`.
