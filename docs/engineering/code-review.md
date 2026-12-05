# Code review

The code reviewer is a subagent with a clean context: the `pathable-engineering` plugin's `code-reviewer` agent, which
preloads the plugin's code reviewer role skill and reads the Pre-ETS addendum at
[`.agents/roles/code-reviewer.md`](../../.agents/roles/code-reviewer.md). The lead starts it on local commits, before
anything is pushed. The role skill and the addendum own its scope, and [Agent rules](../../.agents/agent-rules.md) adds
the Pre-ETS finding rules; this document keeps the reasons. [Orchestration](orchestration.md) owns when it runs and the round.

Lint, typecheck, and Fallow check what tools can check. The code reviewer covers what they cannot: whether the code's
reasoning holds, whether it follows the ownership rules no tool enforces, and whether its tests would notice a
regression. Its findings are input to the lead and the human review, not approval.

## Scope

One reviewer owns what tools cannot check, so the code's reasoning, ownership and tests get a reader and nothing is
checked twice. The core categories and what is left to the other reviewers are in the plugin's code reviewer role
skill; Pre-ETS adds `module-ownership` in [its addendum](../../.agents/roles/code-reviewer.md#categories).

## Severity

Two levels keep the push decision simple: only a defect that would let the change merge wrong blocks it. The levels
are in [Agent rules](../../.agents/agent-rules.md#severity), and the security, architecture and UX reviewers use them
too.

## Findings

A finding is verified and concrete so the lead can answer it without re-deriving it. The format is in
[Agent rules](../../.agents/agent-rules.md#findings).

## Rounds

A repeat round reviews only what changed, and the lead answers every finding, as
[the skill's Round](../../.agents/skills/orchestrate/SKILL.md#round) sets; a reviewer never steps up
([Which roles step up](../../.agents/skills/orchestrate/models-and-effort.md#which-roles-step-up)).

## Escalation

A finding that changes the specification or plan, or the scope, is a person's decision, so the reviewer hands it up
instead of settling it in the round. The cases are in [Agent rules](../../.agents/agent-rules.md#escalation), and the
[stop points](../../.agents/skills/orchestrate/SKILL.md#stop-points) say what the lead does with one.

## Model choice

The reviewer runs on a stronger model than the implementer, as [Models and effort](../../.agents/skills/orchestrate/models-and-effort.md)
sets. A different model makes blind spots less correlated with the code's author. Its independence also comes from its
clean context and its input of request fields only: it never sees the lead's description of the change or another
reviewer's findings.
