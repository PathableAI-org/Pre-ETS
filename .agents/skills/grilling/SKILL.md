---
name: grilling
description: Interview a person relentlessly about a Pre-ETS plan, decision or idea until you share an understanding, asking every open question each round with a recommended answer. Use to stress-test a plan or to shape a delivery before any issue or code exists, or when a person uses a "grill" phrase. Writes nothing itself.
---

# Grilling

<!-- Adapted from mattpocock/skills skills/productivity/grilling/SKILL.md @ v1.3.1. MIT License, Copyright (c) 2026 Matt Pocock. -->

Interview the person relentlessly until you reach a shared understanding. Map
the plan as a **design tree**: every decision branches into the decisions that
hang off it.

This skill writes nothing: no file, requirement, plan, issue, branch or
comment. Recording what was settled belongs to the skill that invoked it, or to
the workflow the person runs next, and only after the person agrees.

## Rounds

Work the tree in **rounds**. The **frontier** is every decision whose
prerequisites are already settled: the questions you can ask now without
guessing at answers you have not heard yet. Ask the whole frontier in one
round. Number each question and give your recommended answer. Then wait for the
person's answers before the next round.

Format a round like this:

```text
❓ **Q1** - **<question title>**: <question body, may be several paragraphs,
including multiple choices>

➡️ <your recommended answer>

---

❓ **Q2** - **<question title>**: <question body>

➡️ <your recommended answer>
```

Word each question so that "yes" accepts your recommended answer.

Each round the person answers reshapes the tree: settled decisions push the
frontier outward and unblock questions that depended on them. Recompute the
frontier and ask the next round. A question whose answer depends on another
question still open in this round belongs to a later round.

## Facts and decisions

Finding facts is your job, never the person's. When a frontier question needs a
fact from the repository or its tools, dispatch a read-only subagent on the
`haiku` model (the `Explore` or `general-purpose` agent type), as the lookup row
of [Models and effort](../orchestrate/models-and-effort.md)
sets, with a narrow question, such as "which accepted requirements in
`docs/requirements/` mention the idle timeout, and which of their ACs name a
warning?". Do not hand it the plan or ask it to judge anything. Do not ask the
person for anything you could look up.

Do not block on it. A running lookup is an unsettled prerequisite, so only the
questions downstream of it wait for the subagent to report; ask the rest of the
frontier now. The decisions are the person's: put each to them and wait.

## Planning a delivery

When the plan is a delivery, seed the design tree from the sections of the
[delivery issue template](../../../.github/ISSUE_TEMPLATE/delivery.md), in
dependency order. Link the owning documents; do not restate their rules. They
win on any conflict, and the
[constitution](../../../.specify/memory/constitution.md) wins over them.

1. **Outcome** first: the capability or enabling result the delivery gives.
   Everything else depends on it.
2. **Requirements**: the accepted requirement IDs and the exact AC numbers the
   outcome covers, and any partial coverage. Only requirements merged into
   `main` are accepted; a proposed one is a dependency, not scope, and new or
   changed behavior needs a requirement first. Read the
   [requirements guide](../../../docs/requirements/README.md) and look up the
   entries as above.
3. **In scope** and **Out of scope**: included behavior and conditions, enabling
   work tied to the criteria it supports, and adjacent work or undecided policy
   left out. Read the [delivery guide](../../../docs/delivery/README.md), the
   strategy documents and workspace guides that
   [AGENTS.md](../../../AGENTS.md) routes the change to, and look up facts as
   above. Do not invent policy to settle a question; an unresolved product
   decision becomes a dependency.
4. **Dependencies**: prerequisites and unresolved decisions, with start
   dependencies kept apart from shipping gates.
5. **Risk**. Recommend a value on each axis of the
   [risk matrix](../../../docs/engineering/git-workflow.md#risk), reversibility,
   blast radius, and data, with its reason, from the floors the classifier's
   path lists would set. Name the regulatory attribute from the linked
   requirement IDs, and name the irreversible change for R3. When it is
   unclear which value applies, recommend the higher one. The maintainer sets
   the values. Say so when the regulatory attribute comes from a requirement
   classified `Regulatory` or `Security`: the maintainer cannot set it aside
   without a feature-specific exception under the
   [constitution's governance](../../../.specify/memory/constitution.md#governance).
6. **Durable or one-off**: for each piece of verification evidence, whether its
   check stays in the repository or runs once with its result in the pull
   request. Ask it as its own question, never inside a batch of yeses.
   Recommend one-off unless you can name the consumer that depends on the claim
   continuing. Tooling used only as part of CI infrastructure gets one-off
   evidence, never durable tests. The `plan-verification` skill of the
   `pathable-engineering` plugin holds the rule.

**Completion evidence** follows from the earlier answers and from what the risk
requires in
[Verification by risk](../../../docs/engineering/verification-harness.md#verification-by-risk)
and [Testing as evidence](../../../docs/engineering/testing/README.md); confirm
it last.

## Ending

The session is done when the frontier is empty: every branch of the design tree
visited, nothing left silently assumed. Do not act on the plan until the person
confirms that you have reached a shared understanding.
