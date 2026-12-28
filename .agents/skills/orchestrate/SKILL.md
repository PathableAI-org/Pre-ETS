---
name: orchestrate
description: Lead one Pre-ETS task through local implementation, the reviews and verification its risk requires, and one pull request opened ready for a person to review and merge.
argument-hint: <task file path | issue number or URL | task-source reference | "prose goal">
---

# Lead a task

This skill is Pre-ETS's extension of the shared `orchestrate` loop in the `pathable-engineering` plugin
(`pathable-engineering:orchestrate`), plugged in through the profile at [`.agents/orchestration.yml`](../../orchestration.yml).
The shared skill sets the loop every PathAble repository keeps; this skill and the files beside it set how Pre-ETS runs
it, and where the two differ, these files win. Answer every rule question from these files first.

Your argument is one of these:

- a path to a [task file](task-file.md) with `confirmed` set: go to [Start](#start);
- a path to a task file with `confirmed` empty, an issue number (`#123`) or URL, a
  [task-source reference](#task-sources), or quoted prose: run [intake](intake.md) first;
- nothing: ask whoever started you.

Where these files say "the person", a lead started by a caller with no person in its conversation reports to the
caller, as [Callers](fresh-context.md#callers) defines. In a fresh context, check that this skill's files and the agent
types are available; if not, read [fresh-context.md](fresh-context.md).

This skill owns every rule you run by. [risk.md](risk.md) owns the risk matrix,
the classifier and the required reviewers. Before you start, read [task-file.md](task-file.md). Do not read the
owning documents whole; follow every other link when its step comes up.

## Subagents

Start each core role (implementer, code reviewer, scope reviewer, verifier, and the checker of the [check-report
pass](verification.md#check-report-for-the-verifier)) from the agent the profile's `roles` entry names: the plugin's
`pathable-engineering:<role>` agent, or the Pre-ETS agent under `roles.<role>.agent` (the `verifier`). Either way it
preloads the plugin's role skills and reads its addendum in `.agents/roles/`. Check that each core role's reply ends
with its `core:` line, as the shared skill's Roles section says, and do not use a reply without it. Start each other
role from its `.claude/agents/` definition, or from the plugin agent its profile `reviewers` entry names (the comment
reviewer, `pathable-engineering:comment-reviewer`, and the **formal-specs reviewers**: the spec, translation, coverage
and test reviewers and the claim breaker, each `formal-specs:<name>`), and a lookup as a read-only subagent or Explore
at its [row](models-and-effort.md#roles); never a fork. Pass only its request fields, never a description of the change,
its intent, what to check or another reviewer's findings. Subagents reply only to you; none writes a git note or posts a
record, note or finding on GitHub. You answer each finding and write the pull request body.

## Working rules

- One lead session per task, and one task per lead session. Never set `CLAUDE_CODE_EFFORT_LEVEL` in your shell: it
  overrides session, skill and subagent effort. Only you commit and push. The implementer works in your tree only while
  you wait on it (and the checker, running a procedure, only reads it). The check-report checker runs in your tree, writing only
  build output, while you leave the tree alone; other subagents write only private pages and files in their own scratchpad.
- Do not poll. Run long commands and subagents in the background and end your turn. While
  waiting on CI or a person, schedule at most one check-in about two hours out (`send_later` in the cloud), never as a loop.
- Run a short lookup yourself (a git or `gh` command, a quick read of a check's output); use a lookup subagent only to
  digest a lot of material. The edit, build and check loop is not a lookup.
- A reminder about uncommitted or unpushed work while a subagent runs is no reason to commit or push early: say so and end your turn.
- In a cloud session, where GraphQL is blocked, take each pull request and issue step by its REST route in the shared
  skill's `cloud-sessions.md`.
- When another lead's merged work conflicts with yours on a shared file, resolve it by merging `origin/main`.
- File an unrelated defect as [Agent rules](../../agent-rules.md#defects-found-along-the-way) says, including one the
  implementer, the checker or the verifier reports; name the issue in
  your round summary; never add it to the pull request's scope.
- A role's model, effort and step-ups: [models-and-effort.md](models-and-effort.md), read when a result shows a role missed or you start a lookup.

## Stop points

Stop for the person only when their answer could change what ships and you cannot stand behind one answer: at one of the
shared skill's reasons to ask, or at a stop that stays, below. Stop as soon as the stop is known, not after the reviews
finish. At a stop of any kind, send the person the open findings or question, your options and your recommendation, and
wait. Work that does not depend on the answer may go on meanwhile, except that nothing new starts at a requirement
problem.

### Reasons to ask

The shared skill's Reasons to ask (in its `SKILL.md`, under Stop points) are the only reasons to stop for a choice you
would otherwise make yourself, each logged under its category there. Pre-ETS adds none and removes none.

### Stops that stay

Stop and wait, too, at each of these. The category in parentheses is the shared skill's Question log category you log
it under:

- The pull request is ready for review (`merge-approval`). Unless the profile's `plan-approval.mode` is `on`, a person
  reviews and approves every pull request, and merges it or asks you to; their approval is the only gate.
  [Approval](#approval) says how you ask for it and what counts as it.
- The [task file](task-file.md) needs the person's confirmation (`scope`): once at intake, when you wrote scope or an
  acceptance criterion its source does not state, and again, before starting roles, when a round or the `required`
  list shows it needs scope its source does not state, or a claim or plan-held item that neither its source states nor
  its issue's acceptance criteria let you draft. A file filled from its issue or task source does not stop, including
  the claims, procedure, user flows and plan-held items you draft from a spec or child issue's acceptance criteria as
  [Intake](intake.md) step 3 says.
- The counted files are estimated above the profile's `size-limit` (`size`). Propose a split.
- A round ends with a code, comment, formal-specs, security, architecture, UX or verification finding open as blocking
  in round three or later, whether new or carried (`review-round-three`). Rounds on the fix of findings Copilot raised
  after the push are counted apart: the first review round on that fix is round one of a new count. A UX or verification
  finding counts its rounds from the first round, in its count, in which the observer that raised it ran, which is its
  round one. Scope findings are advisory: they never hold the push by severity or trigger this stop, but you answer each
  one. Send the open findings and your options.
- A blocking finding whose fix needs a design trade-off, or that sets two documented guarantees against each other
  (`design-trade-off`).
  Stop when it first appears, with options, instead of trying fixes round by round. This stop, a correction and a
  delivery-scope or requirement discovery apply in every count.
- The implementer reports a conflict between a test, fixture, claim or protected item and the task, and settling it
  would change the confirmed definition (`definition-conflict`).
- A correction under the [corrections rules](#corrections), or a
  delivery-scope or requirement discovery (`profile`), even when it also leaves a criterion unable to hold.
- A check that still fails after the implementer worked on it at the ceiling of
  [the ladder](models-and-effort.md#the-ladder) and you took it back (`ladder`). Send your check report and what you tried.
- A subagent that failed or hit a usage limit twice running, or replied twice running without its `core:` line, or a
  `builders`, `reviewers` or `test-gate` entry that is malformed or names an agent or skill this session does not have
  (`subagent`).
- A problem in an accepted requirement or operations expectation (`requirement-problem`): its text can be read in ways
  that give different outcomes, or it contradicts itself or another. Follow the shared skill's `requirement-problem.md`:
  tell the person at once, stop the work that depends on it, finish only what is already under way, and start nothing
  new until the person says to go on. Behavior that no accepted requirement covers is a delivery-scope or requirement
  discovery instead.
- A problem in a spec claim (`claim-problem`), such as one that can be tested in different ways, a missing claim or a
  spec gap, as the shared skill's `review.md` Claim problems section says. Only the work that depends on the claim or the
  missing rule waits. A missing claim is this stop, not a delivery-scope or requirement discovery, even though no
  accepted requirement covers the rule.
- A blocking finding still open at the end of the [test gate](#round)'s round three (`test-gate`), counted and put to
  the person as the shared skill's `test-gate.md` Clear section says. Gate rounds count apart from review rounds.
- Any other question a formal-specs reviewer marks `for the person` (`profile`), as [Round](#round) step 3 says.
- A forbidden-data finding (`profile`).

A correction, a delivery-scope or requirement discovery, a formal-specs reviewer's question and a forbidden-data finding
have no category in the shared skill, so the profile names them under `stop-points` and you log them as `profile`. A
lead never decides one of them itself.

[Recording and changing risk](risk.md#recording-and-changing-risk) owns raising a
risk value, or a floor that rises between rounds. A delivery-scope or requirement discovery and a correction stay stops.

### Standing decisions

When an epic session coordinates you, follow the shared skill's `standing-decisions.md`. A record it tells you to apply
is the person's answer at the stops above, so do not stop for it; a record never approves a pull request. Pre-ETS adds
one thing: when the record changes what the task file says, it is also the person's confirmation of that change, so
write the record's words and its link into the section it changes, and update `confirmed` as
[task-file.md](task-file.md) sets.

### Approval

The shared skill's `merging.md` owns the person's approval of the pull request, and Pre-ETS adds nothing to what counts
as one. Its Approval section says what approves a head, including the `approve <head SHA>` form for a pull request
opened under the person's own account, and that an approval given in answer to a request stating it approves enqueueing
that head is the person's ask to enqueue it. It also says how to handle and log a `Decided without asking` entry the
person reverses. Its The approval request section says what the request carries. Its Asking a person for approval
section says how exactly one session asks, once, naming the head; that no session writes a review, review comment, pull
request comment or the `approve <head SHA>` form on GitHub; and that no session re-posts an unanswered approval request
or reminds the person of one, except for the one reminder a coordinating session sends. In Pre-ETS terms:

- A [caller](fresh-context.md#callers) is the plugin's coordinating session: when one routes your questions, it puts
  the approval request to the person and you do not ask as well.
- An approval covers a later head only as the shared skill's `merging.md` Approval across merges of the default branch
  says; for any other head, such as an older head followed by a fix commit, ask once for the new head.
- [Merge timing](#merge-timing) gives the exact enqueue command.
- **Plan approval.** The profile's `merge: plan-approved` and `plan-approval` block set the mode, the marker and the
  Pre-ETS person-only classes (`plan-approval.person-only` in `.agents/orchestration.yml` is their one list); the
  shared skill's `plan-approval.md` Modes says what you do in each mode. Record the result on the Evidence section's
  `Plan approval:` line, naming a person-only class as the failing item when one covers the pull request.

### Notifications

At a stop, or when blocked or a subagent failed or hit a usage limit, send a push notification: one line leading with
what to act on. One that waits on the person ends with the question this stop asks. Send it once, and never list
questions you already sent: one the person has not answered yet is not news.

### Decided without asking

Decide every other choice yourself, as the shared skill's Decided without asking (in its `SKILL.md`, under Stop
points) says, with its categories, and record each one in the Evidence section as
[pull-request.md](pull-request.md#evidence-section) sets. Log every stop on that section's `Stops for the person`
line, as it sets. The line between asking and deciding moves only through a change to the shared skill; a lead never
moves it on its own.

## Start

1. Read the task file whole. It is the only statement of the task, and nothing else about where the task came from
   changes the loop. Never build on a file whose `confirmed` is empty,
   and never add to it or reword it yourself: when a round shows it needs scope, a claim or a plan-held item it does
   not hold, stop, and the person confirms the change in the file (with `approved-items: source` that is a
   [correction](#corrections) instead), unless a
   [standing decision](#standing-decisions) already confirms it. When you resume and the file
   is gone, restore it from the pull request body, or run intake again when nothing was pushed.
2. Apply each front-matter key as [Task properties](task-file.md#task-properties) sets it.
3. Estimate the counted files by the profile's `size-limit` rule. Use a stack
   only with the person's approval.
4. Resume an existing pull request or branch for the task. Otherwise work on `branch`: check it out when
   `arrival-branch` is `yes`, and create it as
   [Branches](#branches) sets when it is `no`.
5. Run `pnpm classify --paths <expected-paths> --task <task file>`, adding `--raise` as Round step 2 does, and tell
   the person the predicted roles it lists and that the diff may add more at the first review round; the diff-based
   run each round stays the authority. When `expected-paths` is `none`, run the classifier as Round step 2 does, with
   `--head` at the branch's head, instead.
6. Check and match the profile's `builders` entries, and any `reviewers` entry with `paths` or `when`, and assign the
   parts, as the shared skill's `specialists.md` says. Tell the person which entries apply.
7. Check and match the profile's `test-gate` entries, as the At Start section of the shared skill's `test-gate.md` says,
   and tell the person whether the gate runs.

## Round

1. **Build.** Implement only the task. [What you keep](build.md#what-you-keep) says what you write yourself:
   - Keep the [digest](build.md#digest). Start the `implementer` with the [brief](build.md#implementer-brief), or each
     part's builder in turn when a `builders` entry names an agent, as the shared skill's `specialists.md` says. When the
     last one replies, run the [check step](build.md#check-step) yourself. Name each check pass in the round summary, and the
     tokens each reviewer, verifier or checker completion in the round reported, in one short clause.
   - **Test gate.** When a `test-gate` entry applies, build the tests first, uncommitted and before any check step, and
     start the code only once the gate is clear, as the shared skill's `test-gate.md` says. Its After
     the gate section says which later changes go through the gate again. The gate's briefs and requests are in
     [build.md](build.md#implementer-brief) and [review.md](review.md#test-gate-requests).
   - If anything fails, see [When a check fails](check-fails.md).
   - Read and own the diff. Commit locally only when your check report shows every check passed, apart from checks
     carried forward from the last full pass as [Full pass and fix round](build.md#full-pass-and-fix-round) allows,
     and nothing changed by checks on the tree you commit, and commit all of it: send a change you do not accept back to the implementer
     as a failure.
2. **Review round.** Run `pnpm classify --base <base SHA> --head <local head SHA> --task <task file>`, adding `--raise <value>,...` for each
   value you raised above its floor, and paste its output in the round summary. In the first round, start exactly the
   roles in its `required` list plus each profile `reviewers` entry whose `paths` or `when` matches the committed diff,
   as the shared skill's `specialists.md` says; a match never removes a role. In a later round, start the roles step 3
   names. Start each in a fresh context with only its [request fields](review.md#requests):
   - the code, scope, comment, formal-specs, security and architecture reviewers among them, in parallel. A coverage or
     test reviewer first stops for a [blind reader](review.md#blind-readers), which is not its review;
   - the `verifier`, the `ux-reviewer` and a procedure's checker, when required, not alongside them: start them in the
     first round, whichever it is, in which every code, security and architecture reviewer that the latest classifier
     run requires, and the comment and formal-specs reviewers when their entries match, has reviewed and none of their
     blocking findings is open once step 3 has answered that round's replies. Start them on the head step 3 leaves, as
     [verification.md](verification.md) sets, with that round's number; step 3 answers their replies. Pass the verifier
     the [check report](verification.md#check-report-for-the-verifier) for that head. The verifier may still be running
     when you push in step 4; the UX reviewer and a procedure's checker report before the push.
3. **Answer.** Read every reply. Answer every finding with a fix, which goes through step 1, or a written justification,
   and record each in the Evidence table. Put accepted fixes in one batch. An `escalation` item a formal-specs reviewer
   marks `for the person` is a question only the person settles: put it to them as written, as a `requirement-problem`,
   `claim-problem` or `profile` stop, and pass their answer back under `previous`. Before you answer a cheat the claim
   breaker reports, have the test reviewer [judge it](review.md#cheats). Then:
   - An advisory fix goes through step 1 (the implementer or your edit, then the check step) and is committed without
     a new review round. Record the finding's closure as `fixed, not re-reviewed`.
   - A blocking fix takes a review round of only the reviewer that raised it, plus each role that
     `pnpm classify --base <since> --head <head> --task <task file>`, with step 2's `--raise`, lists in `required` for
     the fix diff alone and that has not yet reviewed those paths, where `<since>` is the head the round reviewed. A
     blocking finding you justify instead takes a review round of the reviewer that raised it. Start a reviewer that
     ran before with its own previous findings and your answers, plus `since: <sha>`, the commit it reviewed last, so
     it reviews only what changed.
   - A fix of either kind on a head that a verifier, UX reviewer or procedure checker has observed takes that observer
     again on the new head, once any review round these bullets set for the fix commits leaves no blocking code,
     comment, formal-specs, security or architecture finding open. The verifier and the UX reviewer re-establish only
     what the change since they last observed could affect; a procedure checker runs the whole procedure again.
   - Rerun the classifier on the new head as step 2 does, and paste it in the round summary for the Evidence section.
     Match the profile's `reviewers` entries again too. When the `required` list or the matches gain a role, run that
     role on the whole diff.

   Repeat steps 2 and 3 until [the loop is clean](review.md#clean-loop). At a stop point, send the person the open
   findings, your options and your recommendation.

4. **Push.** Only when the loop is clean: bring the [pull request body](pull-request.md#pull-request-body) current,
   push, and open or update one pull request ready for review, not draft. A verifier still running goes on while CI
   runs on the pushed head.
5. **CI and verifier.** Fix a CI failure, and a verifier reply that does not pass as [Clean loop](review.md#clean-loop)
   sets, through steps 1 to 3 before pushing again; the verifier then runs again on the new head, as step 3 sets. A
   verifier still running on an older head finishes first, so the head instance stays its own; then start it on the
   new head with that reply as `previous` and its head as `since`, alongside any other observer step 3 requires there.
   Bring the Evidence section's claims, telemetry rows and `Verified SHA:` current each time it reports. Before a series of fix pushes, mark the pull
   request draft and ready again once, per [Review](#review).
6. **Hand off.** When the verifier is required, hand off only once its latest reply passes as
   [Clean loop](review.md#clean-loop) sets for the verifier, and CI has passed on the pull request's head: the verifier gates
   this request for the person's approval, not the push. Ask for the person's approval of the head once, as [Approval](#approval) says, and end
   your turn. They review and merge, or approve the head, which asks you to enqueue it.
   Keep the branch current with `main` meanwhile. Answer each Copilot finding as
   [Review](#review) says, and never pass Copilot's comments to a
   subagent. If the person asks you to wait for Copilot's review, read [copilot.md](copilot.md); when the pull request has merged, read [wrap-up.md](wrap-up.md).

## Git facts

The Pre-ETS git facts the shared skill reads through the profile's `docs.git-workflow` key, which names this file.
Where the shared skill's `merging.md` gives a default command, the command here wins.

### Branches

A task run through the loop branches from current `origin/main` as `<type>/<short-slug>`, using its Conventional Commit
type. Do not put the GitHub issue number in the branch name; name the issue in the pull request title and body. A
[task source](#task-sources) may name its branches differently and hand the lead a branch that already exists.

### Task sources

A task source is a workflow that produces tasks for the loop. The loop knows a task only by its
[task file](task-file.md). A source's section here, or the document it links to, owns how its tasks fill that file, as
a table of the values to write, so intake fills it without an interview. No task source is in use.

### Commits and pull request text

Use a Conventional Commit title, such as `feat(session): establish distributed application sessions for #218` or
`docs(spec): specify distributed application sessions for #218`.

Make explicit commits for coherent steps. Fixup commits are acceptable before the first review, and only while you own
the branch and no other work is based on the old commits; after review starts, add commits. Keep each new tool setup in
its own focused commit with its configuration, lockfile updates, documentation and validation. Keep machine-local
configuration and credentials out of commits, and do not commit generated output, coverage, build directories, tool
reports, critique transcripts or temporary probes.

Pull request bodies use the templates in `.github/PULL_REQUEST_TEMPLATE/`. A pull request associates its spec or child
issue with `Contributes to #N`, and uses `Closes #N` only when its completion evidence satisfies that issue. A child
issue of a spec issue is satisfied by its one pull request, which says `Closes #N`. A spec issue whose completion
evidence covers more than one pull request, or includes a release, keeps `Contributes to #N` in each. No pull request
closes an issue merely by existing.

### Stacks

A stack is used only with the person's approval, mainly to isolate generated or vendored churn from the change that
needs it. Each pull request targets the one below it, so a reviewer sees that layer's diff, and the pull requests are
linked with GitHub's stacks REST API. Each goes through the loop like any other pull request. Merging a stacked pull
request also merges every open pull request below it, so those need the same approval.

### Review

Human review is the approval; Copilot advice is input to it. The organization requests a Copilot review on every push
to a non-draft pull request and skips drafts, so mark the pull request draft before a series of intermediate pushes
such as CI fixes, then ready again once. Do not request a fresh review for a push that does not change a decision.

Respond to each Copilot finding as accepted, rejected with a reason, or waiting on a human decision. Do not apply
findings automatically. When a decision's content changes, name the changed decision and ask for review again.
GitHub's merge rules remain the authority for whether the pull request can merge.

### Merge timing

Merge only as [Approval](#approval) says: passing checks and Copilot comments do not approve a pull request. `main`
merges through GitHub's merge queue, which squash-merges with the pull request title as the commit subject once
`CI result` passes on the merge group, so the title is the durable history. Enqueue with exactly
`gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/<number>/merge-async -f merge_action=merge_queue`; what the settings
and hook allow, deny or prompt for is in [Claude Code guardrails](../../../README.md#claude-code-guardrails). The
request takes no head SHA, so check immediately before it that the pull request's head on GitHub is the head the
approval covers. Follow the queued request with
`gh api repos/PathableAI-org/Pre-ETS/pulls/<number>/merge-async/<request id> --jq '.status'`, run on its own; to
poll, repeat it as separate commands, never inside a loop.

### Corrections

Change the earliest owning decision. A correction to an algorithm or private implementation is an implementation
change. A public signature, error contract, module boundary, telemetry contract row, or acceptance criterion belongs to
the task file the person confirmed (its acceptance criteria, claims and plan-held items) for the task that owns it. A
delivery-slice scope or accepted requirement belongs to the plugin planning flows or the requirements workflow; stop the
affected feature work.

When the pull request that owns the decision is still open, fix it through the loop. When it is already on `main`, open
a corrective pull request and leave the original squash commit in history. Report which decisions changed, which
downstream assumptions and public contracts are affected, which verification must be repeated, and which earlier
evidence no longer applies.
