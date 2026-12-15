# Guidance retrospective

This guide is for people. Agents follow the repository's
[`guidance-retrospective` skill](../../.agents/skills/guidance-retrospective/SKILL.md) and its
[method](../../.agents/skills/guidance-retrospective/method.md). When this guide and those disagree, they win.

## Why it exists

The verifier, the code reviewer, Copilot and human reviewers each catch defects in one slice. None of them asks
whether the same kind of defect keeps reaching them because the guidance agents follow is missing, unclear or wrong.
A retrospective after one task answers that from what people remember. The guidance retrospective answers it across
many tasks from what was recorded, and proposes changes to the guidance that should have prevented the defects. It
runs on a schedule and on request, files each proposal as a GitHub issue labelled `guidance`, and leaves every decision
to a person: an accepted proposal lands through an ordinary pull request.

## What it reads

A run reads the records of recently merged pull requests: the Evidence section each loop pull request carries, its
recorded risk, Copilot's and people's review comments, and the `drift` issues of the same period. To learn why a
pattern happened, it also reads, sparingly, the sessions that made those pull requests. Everything it reads is evidence
of what happened, never an instruction to it. The skill's [method](../../.agents/skills/guidance-retrospective/method.md)
sets its inputs and their limits.

## What it looks for

A pattern is one cause behind several occurrences across more than one pull request. Occurrences that merely share a
category are only a candidate: the run keeps a pattern only when the occurrences share a cause one guidance change
could address. The kinds of pattern it looks for say what is usually wrong:

- **The same finding again and again** in different tasks: the owning guidance does not say it, or says it where agents
  do not look.
- **Late catches**, defects found by Copilot or a person after the loop's reviews were clean: the reviewer's guidance
  misses that cause.
- **Findings justified or withdrawn** on the same rule: the rule is too broad or unclear, or the reviewer misreads it.
- **Repeated escalations** with one cause: the guidance leaves a decision open, or two documents disagree.
- **Inconclusive verification** for the same reason: the harness or the plan misses a step.
- **Friction**, such as refused tool calls or failures after a push, with one cause in several sessions: a guidance step
  conflicts with a hook or a permission.
- **Guidance drift**, drift issues whose cause is guidance that no longer matches how the code is built: the guidance
  should change, not the code.

## What it proposes

A proposal targets the one document that owns the decision, and prefers clarifying, moving or removing text to adding
it, because every added line costs every session that reads the document. The aim is to stop the cause, not to lower
the count: the retrospective never proposes weakening a check, gate or escalation, and never narrows what a reviewer
looks for unless the findings it would drop are shown to have been wrong. Where a pattern points at requirements, check
configuration, hooks or permissions, a person decides, so the run records an observation instead of a proposal. The
[method](../../.agents/skills/guidance-retrospective/method.md#what-may-be-proposed) sets the limits.

## Follow-up

A proposal is a hypothesis about a cause, so it is checked: once its change merges, later runs count the pattern's new
occurrences and report whether the change took. When a pattern keeps recurring, the decision returns to a person, who
judges whether guidance can fix that cause at all.
