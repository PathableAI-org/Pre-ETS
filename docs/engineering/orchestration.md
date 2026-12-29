# Orchestration

This guide is for people. Agents follow the repository's [`orchestrate` skill](../../.agents/skills/orchestrate/SKILL.md),
which extends the shared `orchestrate` skill of the `pathable-engineering` plugin through the profile
[`.agents/orchestration.yml`](../../.agents/orchestration.yml). When this guide and those disagree, they win.

Pre-ETS delivers each change through one loop. A **lead** session takes one task, hands the code to an implementer,
runs the checks, sends the result to independent reviewers, answers what they find, and opens one pull request that a
person approves. This guide explains why the loop is shaped the way it is. The steps, the request fields each role
takes and the exact stop points are in the skill.

## A task, defined before anything is built

A task starts as an issue, part of one, or a goal a person states. Before the loop builds anything, an intake step
turns it into a written statement of the task: its outcome, what is in and out of scope, its acceptance criteria and,
when the work has behavior, the claims a verifier will check and the procedure an agent can run. The person confirms
that statement, or it is copied word for word from an issue they already filed.

Fixing the definition first matters for two reasons. The loop runs autonomously after intake, so it must not grow its
own scope. And a loop that retries until its checks pass rewards whatever gets them to pass; agreeing on what "done"
means before the build keeps the honest route the cheapest one. Planning a feature, writing its spec or splitting it
into issues happens before this loop, in the plugin's planning flows.

## Why subagents rather than sessions

Earlier, each role ran as its own cloud session, started and briefed by an orchestrator session. That meant five or six
sessions per feature for a person to follow. Subagents give the same independence inside one session:

- **Clean context.** A subagent starts with only its agent definition, the skills it preloads and the fields it is
  given. It never sees the lead's conversation.
- **Fixed fields.** The lead passes each role a fixed set of fields and never a description of the change or what to
  look for, because a reviewer handed the author's hypothesis tends to confirm it.
- **Its own model.** A role keeps its own model and effort, so a reviewer can run on a stronger model than the one that
  wrote the code it reviews.
- **The same guardrails.** The Claude Code permission rules apply to a subagent's tool calls as to the lead's.
- **Replies only.** Subagents reply only to the lead. One session is enough for a person to follow, and pull request
  comments are not a channel between roles.

## Independent reviewers

The checks are chosen and run by a command, so the context that wrote the code never chooses or judges them. What tools
cannot check goes to reviewers, each with one concern so no concern is checked twice or not at all: a code reviewer and
an advisory scope reviewer on every task, and, when the change's risk calls for them, security, architecture and UX
reviewers and a verifier that observes the running head. Which of these a change needs follows from its risk, which a
classifier reads from the changed paths; the skill's [risk reference](../../.agents/skills/orchestrate/risk.md) holds
the matrix and the reviewer table. Two more run by the kind of file changed: a comment reviewer on TypeScript, which
holds the push for comments the change made false or added false and advises on lost reasons, needless comments and
undocumented new exports, and the `formal-specs` and `requirements` plugins' reviewers on specs and tests.

Those last reviewers follow a promise from the requirement to the test. The coverage reviewer asks whether the spec's
claims promise everything the requirements and operations expectations do. The spec reviewer judges the spec itself, and
the translation reviewer asks whether each formal check says what its claim says. The test reviewer asks whether each
test enforces the claim it cites, and the claim breaker shows it by running broken code against the tests. Two of them
also compare their reading with that of a blind reader, an agent that sees only the text it is given, so that knowing
what a claim or a test was meant to say does not hide what it does say.

A weak test is cheapest to fix while no code depends on it. So when a task writes tests that protect a spec claim, the
test reviewer and the claim breaker first review those tests on their own, before the code that makes them pass is
written. This is the test gate. Both run again once the code exists, because only then can a planted bug show whether a
test fails when it should.

The core roles take their rules from the plugin's role skills, so a change to them reaches every PathAble repository at
once, and Pre-ETS adds only its own rules in [`.agents/roles/`](../../.agents/roles/). The comment reviewer and the
`formal-specs` and `requirements` reviewers are plugin agents too. The other reviewers are repository agents in
[`.claude/agents/`](../../.claude/agents/). [Code review](code-review.md) explains the code reviewer, and [the
verification harness](verification-harness.md) explains the verifier.

The lead spends its more expensive model on judgment: making a task clear, then delegating it. Smaller models do well
on work whose scope is clear, so the implementer starts on a cheaper setting and is raised only when a round shows it
did too little. Reviewers are not raised that way: a review that does too little passes what it should have flagged,
and no failed round ever shows it, so they start on a strong setting. The skill's
[models and effort](../../.agents/skills/orchestrate/models-and-effort.md) sets each role's model and effort.

## Rounds

All of this happens on local commits, except the test gate, which reads the tests before they are committed. A round
builds, checks, reviews and answers; the next round reviews only what the answers changed. The lead answers every finding, with a fix or a written reason, and the pull request records each one,
as the skill's [Round](../../.agents/skills/orchestrate/SKILL.md#round) sets.
Only when every review is clean does the lead push, so a person never reviews a head the reviewers have not seen. The
verifier, which observes a running head, starts only once static review has settled, so it observes a head that is not
about to change.

## Stop points: decisions for a person

The loop decides most things itself and records them in the pull request, where the approver reads them once. It stops
for a person only when their answer could change what ships and the lead cannot stand behind one answer: a criterion
that cannot hold, a check that would be weakened, an irreversible step, a blocking finding still open after three
rounds, a design trade-off, a requirement or claim that can be read in two ways, and the merge approval itself. Each
stop is logged with its category, so a later change can move the line between asking and deciding on evidence, never at
one lead's discretion. The skill's [Stop points](../../.agents/skills/orchestrate/SKILL.md#stop-points) lists them.

A person approves every pull request before it merges. Plan-approved merging, which would let an agent approve a pull
request that none of the profile's person-only classes covers, is being tried in shadow first: each pull
request records whether it would have qualified, so the maintainer can judge from real cases before turning it on.

## Why the scenario procedure exists

The loop's guidance is spread across the plugin's skills, the repository's extension, the role addenda and the agent
definitions. A change to one file can quietly change what the loop does somewhere else. The scenario procedure is a set of
fixed questions about what the lead or a role does in a given situation, each with the answer the guidance must still
give. When a change touches the loop's guidance, a fresh checker answers every scenario from the files alone and quotes
the sentences that decide it, so a rule that moved, softened or disappeared shows up as a failed scenario before the
change merges. A deliberate rule change updates the expected answer in the same pull request. Scenario questions were
chosen over an inventory of rules, which would need an identifier on every rule. The scenarios live in the skill's
[scenarios reference](../../.agents/skills/orchestrate/scenarios.md).

## Other agents and Copilot

The loop runs in Claude Code, because its guardrails run there. Work from other agents enters the loop only as local
commits that a lead sends through the reviewers before it pushes. Copilot's pull request review is advice to the
person, not a gate.

## The Evidence section

Every pull request the loop opens records its findings, risk, checks, stops and decisions in a fixed format. That keeps
one task's record readable for its approver, and lets the [guidance retrospective](guidance-retrospective.md) read many
tasks' records to find defects that keep recurring.
