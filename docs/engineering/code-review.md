# Code review

This guide is for people. Agents follow the `pathable-engineering` plugin's code reviewer role skill, the Pre-ETS
addendum at [`.agents/roles/code-reviewer.md`](../../.agents/roles/code-reviewer.md) and the shared reviewer
[Agent rules](../../.agents/agent-rules.md). When this guide and those disagree, they win.

The code reviewer is a subagent with a clean context, which the lead starts on local commits before anything is
pushed. [Orchestration](orchestration.md) explains where it sits in the loop.

Lint, typecheck and Fallow check what tools can check. The code reviewer covers what they cannot: whether the code's
reasoning holds, whether it follows the ownership rules no tool enforces, and whether its tests would notice a
regression. Its findings are input to the lead and the person's review, not approval.

## Scope

One reviewer owns what tools cannot check, so the code's reasoning, ownership and tests get a reader and nothing is
checked twice. The plugin's role skill sets the core categories and what is left to the other reviewers; Pre-ETS adds
module ownership in [its addendum](../../.agents/roles/code-reviewer.md#categories), because the repository's module
boundaries are a rule no tool enforces.

## Severity

Two levels keep the push decision simple: only a defect that would let the change merge wrong blocks it. The security,
architecture and UX reviewers use the same levels, set in [Agent rules](../../.agents/agent-rules.md#severity).

## Findings

A finding is verified and concrete, so the lead can answer it without re-deriving it. The format is in
[Agent rules](../../.agents/agent-rules.md#findings).

## Rounds

A repeat round reviews only what changed, and the lead answers every finding, as the skill's
[Round](../../.agents/skills/orchestrate/SKILL.md#round) sets. A reviewer's setting is not raised after a round: a review
that does too little passes what it should have flagged and no failed round shows it, so the reviewer starts on a strong
setting instead ([which roles step up](../../.agents/skills/orchestrate/models-and-effort.md#which-roles-step-up)).

## Escalation

A finding that would change the task's scope or its confirmed definition is a person's decision, so the reviewer hands
it up instead of settling it in the round. The cases are in [Agent rules](../../.agents/agent-rules.md#escalation).

## Why a different model

The reviewer runs on a stronger model than the implementer, as
[models and effort](../../.agents/skills/orchestrate/models-and-effort.md) sets, so its blind spots are less correlated with the code's
author. Its independence also comes from its clean context and its fixed request fields: it never sees the lead's
description of the change or another reviewer's findings.
