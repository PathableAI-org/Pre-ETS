# Orchestration

A task runs in **one lead session**. A task is a delivery issue, part of one, a docs change, a task from a
[task source](git-workflow.md#task-sources), or a goal a person states. Whatever it starts as, the loop's only input is
its [task file](#task-file), which a separate intake step fills and the person confirms before anything is built.
Planning is out of scope: the lead does not specify or plan.

The lead hands the code to an **implementer** subagent and runs the checks on what the implementer built
with `pnpm check:task`. The lead then runs each independent review as a **subagent** with a clean context. All of
this happens on local commits. The lead pushes and opens the pull request ready for review only when every review is
clean, and a person approves every pull request before it merges (plan-approved merging runs in shadow mode, so it
records whether a pull request would self-merge and still asks the person).

This document is a note for people: what the loop is, who does what, and why it is built this way, with the record of
its decisions. The rules the lead works by live in the
[`orchestrate` skill](../../.agents/skills/orchestrate/SKILL.md), each in the file the lead reads at the step that needs
it, and a lead reads nothing from this document to run a task. The core roles (implementer, code reviewer, scope
reviewer, verifier, and the checker of the verifier's check report) work by the plugin's role skills plus a Pre-ETS addendum in [`.agents/roles/`](../../.agents/roles/);
each other agent definition owns the rules its role works by; and [Agent rules](../../.agents/agent-rules.md) holds the
rules Pre-ETS reviewers share.

The loop extends the shared `orchestrate` skill in the `pathable-engineering` plugin, which sets the loop every PathAble
repository keeps. Pre-ETS plugs into it through [`.agents/orchestration.yml`](../../.agents/orchestration.yml), and
where the shared skill and this repository's skill differ, the repository's skill wins. The core roles' rules are not
copied here: each core role's agent preloads the plugin's `role-common` skill and its role skill, so a change to them
reaches Pre-ETS with the plugin, and Pre-ETS adds only its own rules. A core role runs as the plugin's agent unless it
needs tools a plugin agent cannot have; the verifier is the one that does, for the browser, the Grafana MCP server and
its screenshots page. Every core role's reply ends with a `core:` line naming its role skill, which tells the lead the
plugin's rules were loaded.

[Git and pull request workflow](git-workflow.md#risk) owns risk, [branches](git-workflow.md#branches), [merges](git-workflow.md#merge-timing) and [corrections](git-workflow.md#corrections).
[The verification harness](verification-harness.md) owns claims and the verifier's loop.
The plugin's code reviewer role and [its Pre-ETS addendum](../../.agents/roles/code-reviewer.md) own its scope. This document does not restate them.

## Task file

One **task file** is the loop's only input. It holds the task's outcome, what is in scope, its exclusions, its
acceptance criteria and user flows, its requirement IDs, the [task properties](#task-properties), and the items
[Claims](#claims) calls for. Nothing else about where a task came from changes the loop, so another workflow embeds the
loop by writing the file. The skill's [task-file.md](../../.agents/skills/orchestrate/task-file.md) owns its format and
path, and its [intake.md](../../.agents/skills/orchestrate/intake.md) owns how it is filled.

- **Intake is interactive; the loop is autonomous.** Intake runs in the session the person is talking to. It fills the
  file from the issue or the task source, and interviews the person with the `grilling` skill only for what is
  missing. The loop then starts from the file alone, so the interview never enters its context. A goal that needs new
  or changed behavior leaves intake for the requirements and delivery workflows.
- **Confirmation before the build** lets the lead write the file from the person's answers without the loop growing
  scope on its own.
- **Reviewers read the file as the statement of the task,** so it holds only person-confirmed content and never the
  lead's reasoning.

### Task properties

The loop knows a task only by the properties in its file's front matter, and a task source owns how it sets them. The
skill's [Task properties](../../.agents/skills/orchestrate/task-file.md#task-properties) gives each key's default and
what the lead does when it is set.

## Why subagents, not sessions

Earlier, each role ran as its own cloud session, started and briefed by an orchestrator session. That meant five or six
sessions per feature for a person to follow. Subagents give the same independence with one session:

- **Clean context.** A subagent started from an agent definition begins with only its definition, the skills it
  preloads and the prompt it is given. It never sees the lead session's conversation.
- **Fixed brief.** Each role's instructions live in its definition, with its model, effort and tools, and the fields the
  lead passes it are in the `orchestrate` skill's templates. The fields are fixed because a reviewer handed the
  author's hypothesis tends to confirm it. Each definition tells its subagent to ignore anything
  else in the prompt.
- **Same model rules.** A definition's `model` and `effort` apply for the subagent's whole run, with no ceiling from the
  lead session's own model, so a reviewer runs on a stronger model than the one that wrote the code it reviews.
- **Same permissions.** The permission rules in `.claude/settings.json` apply to subagents' tool calls as to the
  lead's.
- **Replies only.** One session is enough for a person to follow, and pull request comments are not a channel between
  roles.

The skill's [Subagents](../../.agents/skills/orchestrate/SKILL.md#subagents) states what the lead does.

## Roles

One lead, one writer. Exploration and verification may run in parallel.

| Role                   | Runs as                                                                                                         | Writes                                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Lead                   | The one session for the task                                                                                    | Branches, commits, briefs, lead-written code, push, pull request body                     |
| Implementer            | `pathable-engineering:implementer` subagent                                                                     | Uncommitted edits in the lead's working tree, for one delegated task                      |
| Checker                | [`checker`](../../.claude/agents/checker.md) subagent                                                           | Runs only an approved manual procedure; build output and its reply only                   |
| Check-report checker   | `pathable-engineering:checker` subagent, with the [`check-pass.md`](../../.agents/roles/check-pass.md) addendum | Reruns the check step on the head handed to the verifier; build output and its reply only |
| Code reviewer          | `pathable-engineering:code-reviewer` subagent                                                                   | Its reply only                                                                            |
| Scope reviewer         | `pathable-engineering:scope-reviewer` subagent                                                                  | Its reply only                                                                            |
| Security reviewer      | [`security-reviewer`](../../.claude/agents/security-reviewer.md) subagent                                       | Its reply only                                                                            |
| Architecture reviewer  | [`architecture-reviewer`](../../.claude/agents/architecture-reviewer.md) subagent                               | Its reply only                                                                            |
| UX reviewer            | [`ux-reviewer`](../../.claude/agents/ux-reviewer.md) subagent                                                   | Its reply, and a private screenshots page                                                 |
| Verifier               | [`verifier`](../../.claude/agents/verifier.md) subagent                                                         | Its reply, and a private screenshots page for visual claims                               |
| Lookups                | A read-only subagent, or the built-in Explore agent                                                             | Its reply only                                                                            |
| Drift review           | Its own scheduled or person-started session, outside any task                                                   | Drift issues                                                                              |
| Guidance retrospective | Its own scheduled or person-started session, outside any task                                                   | Guidance issues                                                                           |

The reviewers and the verifier are read-only on every branch. Each works in its own detached worktree of the lead
session's clone, at the local SHAs it was given. The implementer is the one subagent that edits files, and only as
[What you keep](../../.agents/skills/orchestrate/build.md#what-you-keep) allows. The checker, which runs only an approved manual procedure, and the check-report checker, which reruns the check step
for the verifier, write only build output and their own scratchpad.

Which reviewers run is the list `pnpm classify` prints for the task file and the raised values, as
[Required reviewers](git-workflow.md#required-reviewers) describes.

### Reviewer scopes

Each reviewer's scope is in its definition, and for a core role in the plugin's role skill and its Pre-ETS addendum:
[code](../../.agents/roles/code-reviewer.md), [scope](../../.agents/roles/scope-reviewer.md),
[security](../../.claude/agents/security-reviewer.md), [architecture](../../.claude/agents/architecture-reviewer.md),
[UX](../../.claude/agents/ux-reviewer.md) and [verifier](../../.agents/roles/verifier.md). Each reviewer has one concern, so no concern is checked twice or not at
all. The scope reviewer's findings are advisory. The verifier's claims are set under [Claims](#claims).

### Claims

The manual procedure, the verifier's claims and the plan-held items are confirmed with the task file so the person
approves what "done" means before anything is built. The skill's
[Claims](../../.agents/skills/orchestrate/task-file.md#claims) says what each task holds, including a task whose
[approved items](#task-properties) come from its source.

## One round

1. **Build.** The implementer builds, or the lead writes a prose-only task itself, and the lead runs the checks.
2. **Classify.** The lead commits locally and runs `pnpm classify` on the local base and head with the task file.
   Nothing is pushed yet.
3. **Review.** The required reviewers run on the local head, each in a fresh context. When the verifier, the UX
   reviewer or a procedure checker is required, the lead starts them in the first round whose code, security and
   architecture findings leave none open as blocking, so they observe a settled head, and runs the head for those that
   observe the app. After a fix they observe the new head again, once any static review of the fix commits is through.
   Before the verifier starts, a `pathable-engineering:checker` subagent reruns the lead's check step on that head; its
   reply is the verifier's check report, which the verifier cites for claims a passed check already shows.
4. **Answer.** The lead answers every finding with a fix, which goes through step 1, or a written justification.
5. **Push.** When the loop is clean, the lead pushes, opens the pull request ready for review, and watches CI. The
   verifier may still be running; a claim it reports violated goes back through the loop and pushes a fix.
6. **Hand off.** When the verifier runs, the lead first waits for CI to pass on the pull request's head and for the
   verifier's latest reply to pass as the skill's [Clean loop](../../.agents/skills/orchestrate/review.md#clean-loop)
   sets. The lead asks for the person's approval once, naming the head, and never re-posts an unanswered request. The
   person reviews and merges, or approves that head with a review on it, which asks the lead to enqueue it.

The skill's [Round](../../.agents/skills/orchestrate/SKILL.md#round) owns each step's procedure.

### Running the head

The verifier and the UX reviewer observe one instance of the committed head, which the lead runs, so each observer's
evidence is attributed by its own tenant and test user. The skill's
[Running the head](../../.agents/skills/orchestrate/verification.md#running-the-head) says how.

## Delegating implementation

The lead runs on a more expensive setting than the implementer starts on, as
[Models and effort](#models-and-effort) sets them, so it spends that on judgment and hands the code to cheaper
subagents. Smaller models do well on work whose scope is clear and less well on work that is ambiguous, so the lead
first makes the work clear, then delegates it. The independence that mattered is the checks being chosen and run mechanically, so
the context that wrote the code never chooses or judges them. `pnpm check:task` does that, so the lead runs it and saves a
subagent run per pass, run as the skill's [Check step](../../.agents/skills/orchestrate/build.md#check-step) sets. The implementer is not an independent check, so it gets the full decided task; the checker, which
runs a procedure, gets only the procedure request. A task whose changes are prose only has nothing to gain from a
brief as long as the prose, so the lead writes it. The skill's
[What you keep](../../.agents/skills/orchestrate/build.md#what-you-keep) states what the lead keeps and when it writes
code itself.

## Stop points

The stops keep with the person what only a person decides, and keep a blocking finding from cycling through rounds
without them. The skill's [Stop points](../../.agents/skills/orchestrate/SKILL.md#stop-points)
lists every stop, the notification the lead sends at each, and when the lead may merge. A notification reaches a phone
only while the session has Remote Control connected.

## Defects found along the way

An unrelated defect is filed, not fixed or reported on this pull request, so the pull request stays the task and the
defect is not lost. Filing changes no code, so it needs no approval. The reviewers and the lead file it as
[Agent rules](../../.agents/agent-rules.md#defects-found-along-the-way) says. The implementer, the checker and the
verifier report a defect found along the way to the lead, who files it: the verifier's one write besides its scratchpad
is its screenshots page.

## Concurrency

A person may run several lead sessions on unrelated tasks; they share the person's usage limits. Shared hot spots such
as the [AGENTS.md](../../AGENTS.md) routing table, root `package.json` scripts, `packages/domain/src/index.ts`,
`packages/frontend-services/src/index.ts`, [`scripts/risk/risk-paths.json`](../../scripts/risk/risk-paths.json) and
[Git workflow](git-workflow.md) are files where two lead sessions editing one of them should expect a merge conflict.
The lockfile, `pnpm-lock.yaml`, is not a hot spot: a conflict confined to it is trivial when the lead resolves it by
taking `main`'s lockfile and regenerating it with `pnpm install`, as the shared skill's `merging.md` says under
Approval across merges of the default branch. Root `package.json` scripts stay a hot spot, even when the lockfile
changes with them. The skill's [Working rules](../../.agents/skills/orchestrate/SKILL.md#working-rules) state what the lead does.

## Other agents and Copilot

The loop runs only in Claude Code, because the permission rules in `.claude/settings.json` run only there. Codex and
Cursor stay available to a person outside the loop. Their work enters it only as local commits that a Claude Code lead
session sends through the reviewers before it pushes.

Copilot's pull request review stays advisory, on its [path-scoped lenses](../../.github/instructions/). It is not a
gate; the skill's [copilot.md](../../.agents/skills/orchestrate/copilot.md) says how the lead answers it.

## Evidence section

Every pull request body the loop opens carries an Evidence section in a fixed format, so the
[guidance retrospective](guidance-retrospective.md) can read it. The skill's
[Evidence section](../../.agents/skills/orchestrate/pull-request.md#evidence-section) holds the format.

## Models and effort

The roles split three ways. Work whose scope is unclear goes to the lead on Opus. Work that only judges runs on Opus at
`high`, a fixed setting, except the verifier, which observes a running system and starts at `medium`. Work whose scope
is clear goes to Sonnet or Haiku and starts low: Sonnet does work written to a brief, and Haiku does lookups.

A review that does too little passes what it should have flagged, and no failed round ever shows it, which is why
reviewers keep their row.

The skill's [models-and-effort.md](../../.agents/skills/orchestrate/models-and-effort.md) is the one place a role's
model and effort are set, with the step-ups and the ladder.

### Revisiting the table

Revisit a row when these measures move, read from the pull request bodies' [Evidence sections](#evidence-section):

- verification rounds to a passing result
- reviewer findings fixed versus justified or withdrawn
- defects that escaped to `main` or were first found in human review
- usage-limit pressure: subagents or lead sessions stopped by limits
- review rounds per pull request
- reviewer cost per round, in tokens from each subagent's completion
- check passes per commit
- step-ups per role and their causes. A role that steps up in most tasks starts too low; raise its row. A brief that
  keeps being the cause means the implementer brief needs work, not a stronger setting

## Transition

On 2026-11-30 this loop replaced the session process, and the old process was retired once no open stack remained.
Every task now runs through the loop.

## Wrap-up

When the pull request has merged, the lead cleans up and summarizes; the skill's
[wrap-up.md](../../.agents/skills/orchestrate/wrap-up.md) says how.

## Decisions

The maintainer decided these on 2026-11-30. Change one by editing its row and the documents it links in the same pull
request.

| Decision                                 | Outcome                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit of work                             | Decided 2026-11-30; scope rule changed 2026-12-01. One lead session per task. The task is defined before the loop starts, in its task file; the lead may write that file from the person's answers but never builds on scope the person has not confirmed, and splits above about 20 counted files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Roles, models and effort                 | Decided 2026-11-30; step-ups revised 2026-12-02. Settings in [Models and effort](#models-and-effort); a role raises effort only when a run did too little, and reruns an errored run as it was; the implementer's ladder ends with the lead taking it back; reviewers never step up. The lead writes prose-only tasks, as the constitution's Development Workflow preamble and item 4 allow from 1.10.0 ([What you keep](../../.agents/skills/orchestrate/build.md#what-you-keep))                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Reviewer scopes                          | Decided 2026-11-30; scope reviewer changed 2026-12-02. Security folds in migration data safety; architecture judges system fit; UX drives the running app from the task's acceptance criteria; the verifier absorbs telemetry review and requirements evidence; scope review skips criteria marked `(pull request body)` and leaves prose quality to code review ([scopes](#reviewer-scopes))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Risk matrix and classifier               | Decided 2026-11-30. [Git workflow](git-workflow.md#risk) owns the matrix, the floors, `pnpm classify` and the required reviewers; the loop runs the classifier's `required` list                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Round                                    | Decided 2026-11-30, observer order 2026-12-02. Build and check, classify, review on the local head, answer, push and open ready for review, hand off. The verifier, UX reviewer and procedure checker start in the first round whose code, security and architecture findings leave none open as blocking, those that observe the app sharing one instance, each attributed by its own traces; after a fix they run again on the new head once any static review of the fix commits is through ([One round](#one-round), [Running the head](#running-the-head))                                                                                                                                                                                                                                                                                                                                                                         |
| Local review, replies only               | Decided 2026-11-30. Every review runs on local commits before the first push and replies to the lead only; no git notes and no pull request comments between roles                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Evidence section                         | Decided 2026-11-30. A fixed format in every pull request body: one row per finding, the final classifier JSON, and a Claims table when the verifier ran, so the guidance retrospective can read it; reviewer cost per round and check passes per commit added 2026-12-02; the `Decided without asking` table, the `Test changes` and `New dependencies` lines and a categorised `Stops for the person` line added 2026-12-13; a `Carried forward:` line added 2026-12-13 ([#759](https://github.com/PathableAI-org/Pre-ETS/issues/759)) ([Evidence section](#evidence-section))                                                                                                                                                                                                                                                                                                                                                         |
| Task file and intake                     | Decided 2026-12-01, replacing the claims file and both early stops. One task file is the loop's only input. Intake fills it, grilling when the task is not ready, and one confirmation covers scope, claims, procedure and plan-held items; the pull request body carries it after push ([Task file](#task-file), [Claims](#claims))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Task properties and task sources         | Decided 2026-11-30; restated without naming a source on 2026-12-01. The loop knows a task only by its properties, and a task source owns how it sets them. A source that plans a feature in phases runs each phase as its own one-pull-request loop task from main, never combined; no stack without approval ([Task properties](#task-properties), [Task sources](git-workflow.md#task-sources))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Review rounds and stop points            | Decided 2026-11-30, observer count 2026-12-02. Repeat rounds review only what changed; scope findings are advisory; a blocking finding open in round three, counting a UX or verification finding's rounds from the first run, in its count, of the observer that raised it, or one needing a design trade-off, stops for the person ([Stop points](#stop-points)). Asking line 2026-12-13: the lead stops only at the shared skill's reasons to ask and the Pre-ETS stops that stay, decides and records every other choice under `Decided without asking`, and logs each stop with its category                                                                                                                                                                                                                                                                                                                                       |
| Defects found along the way              | Decided 2026-11-30. An unrelated defect becomes a filed bug issue, never a finding on the pull request                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Agent merge and ready                    | Decided 2026-11-30. An agent merges only when a person asks after approving the current head; auto-merge stays denied. Pull requests are created ready, or marked ready again after a draft, with no gate                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Person's approval is the only gate       | Decided 2026-11-30. The pull request opens ready for review once the reviews are clean; no hook gates it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Stacks only with approval                | Decided 2026-11-30. A stack is used only with the person's approval, mainly to isolate generated or vendored churn                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Copilot advisory                         | Decided 2026-11-30. Copilot's review is advisory and is never forwarded to a subagent                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Transition                               | Decided 2026-11-30. The loop replaced the session process, which was retired with no open stacks remaining ([Transition](#transition))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Constitution 1.6.0                       | Decided 2026-11-30. The constitution's Development Workflow steps describe the loop; stacks only with approval. Principle clarifications: the manual procedure and plan-held items (telemetry rows, client-component reasons, new public signatures) are recorded with the loop task's approved claims; 1.8.0 lets the lead write scope the person confirms                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Lead runs the check step                 | Decided 2026-12-01. The lead runs `pnpm check:task` itself on the tree it will commit; the checker subagent only runs an approved manual procedure. The constitution's Development Workflow preamble and item 4 are amended in 1.9.0. See [Delegating implementation](#delegating-implementation) and the skill's [Check step](../../.agents/skills/orchestrate/build.md#check-step)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Staged check pass                        | Decided 2026-12-13 ([#759](https://github.com/PathableAI-org/Pre-ETS/issues/759)). `pnpm check:task` runs the checks it chooses in stages from fast to slow, runs checks that share no output at the same time, and starts no later stage after a failed one. A fix round (`--since`) runs only the checks chosen for the fix diff and carries the rest forward from the last recorded full pass; a full pass runs again after merging `main` or when the base, the stages or the selection change. See the skill's [Check step](../../.agents/skills/orchestrate/build.md#check-step)                                                                                                                                                                                                                                                                                                                                                  |
| Defects from the implementer and checker | Decided 2026-12-01. The implementer and the checker stay unable to post and report a defect found along the way to the lead, who files it. See [Defects found along the way](#defects-found-along-the-way)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Copilot fix rounds                       | Decided 2026-12-01. Review rounds on the fix of findings Copilot raised after the push are counted apart; the first is round one of a new count. See the skill's [Stop points](../../.agents/skills/orchestrate/SKILL.md#stop-points)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Re-review after a fix                    | Decided 2026-12-02, replacing Lone advisory fix (2026-12-01). An advisory fix is committed through the check step without a new review round and recorded `fixed, not re-reviewed`. A blocking fix is reviewed again only by the reviewer that raised it, plus each role that `pnpm classify --base <since> --head <head> --task <task file>` requires for the fix diff alone and that has not yet reviewed those paths. A justified blocking finding goes back to the reviewer that raised it. A fix on a head that a verifier, UX reviewer or procedure checker has observed still needs that observer again. The constitution's Development Workflow item 5 is read as: each required reviewer reported on a local head, and the head that opens the pull request carries only fixes these rules let through without a new round; it is not amended. See the skill's [Round](../../.agents/skills/orchestrate/SKILL.md#round) step 3 |
| Command evidence channel                 | Decided 2026-12-02. A command run at the head, observed by its exit status and output, is an evidence channel; a checker runs a Procedure of commands with `app`, `tenant` and `credentials` set to `none`. Tooling that changes what a command or script does carries one; a tooling refactor stays `no-behavior: yes` ([harness](verification-harness.md#telemetry-follows-verification))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Predicted risk at intake                 | Decided 2026-12-02. Intake runs `pnpm classify --paths` on the task file's `expected-paths` to decide claims; Start reports that prediction; the diff-based run stays the authority. Intake recommends the lead's effort (`medium`; `high` for a predicted verifier or over 10 counted files). See [Floors and the classifier](git-workflow.md#floors-and-the-classifier)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Guardrail architecture review            | Decided 2026-12-02. A change to the loop's own guardrails (agent definitions, the orchestrate skill, agent rules, the classifier and task checks, Claude Code settings, the pre-commit hook, CI workflows) adds the architecture reviewer by path and leaves the floors as the other lists set them ([Required reviewers](git-workflow.md#required-reviewers))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Scenario procedure for guidance          | Decided 2026-12-02. A change to the orchestrate skill, `.agents/agent-rules.md` or an agent definition runs the standing scenario procedure: fixed questions with expected answers that a fresh checker answers from those files alone, quoting the deciding sentences; the classifier lists the checker; a failed scenario is a failed procedure step; a deliberate rule change updates the expected answer in the same pull request. Scenario questions rather than a rule inventory, which would need an ID on every rule. See [Orchestration scenarios](orchestration-scenarios.md) and the skill's [Clean loop](../../.agents/skills/orchestrate/review.md#clean-loop)                                                                                                                                                                                                                                                             |
| Spec Kit and constitution removed        | Decided 2026-12-10. Spec Kit, its `specs/` history, its pull request templates and the constitution are removed; rows above that cite the constitution are history. No task source is in use.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Verifier beside CI                       | Decided 2026-12-13 for #760, adopting the plugin rule of PathableAI-org/agent-plugins#33. The lead still runs the check step; on a task with the verifier, a `pathable-engineering:checker` subagent reruns it on the head handed to the verifier, and that reply, with a `check:task report:` line the `check-pass.md` addendum adds to quote each check by name, is the verifier's check report, since the plugin's check report takes only a checker subagent's reply; `bdd results` still comes from the lead's check step. The verifier cites a check it shows passed instead of observing that claim again, and observes the running head for the rest. It may report after the push while CI runs, and its result gates the request for the person's approval instead of the push. See the skill's [Round](../../.agents/skills/orchestrate/SKILL.md#round) steps 2 and 4 to 6                                                   |
| Approval once, by review                 | Decided 2026-12-13 for #762, adopting PathableAI-org/agent-plugins#34. One session asks the person once for approval, naming the head, and no session re-posts an unanswered request. An approving review on that head, or, on a pull request opened under the person's own account, their review, review comment or pull request comment whose whole body is `approve <head SHA>`, approves it. An approval covers a later head only when every commit since is a merge of `origin/main` whose conflicts were all trivial, as the plugin's Approval across merges of the default branch says; any other new head needs a new approval, asked once. The lead still checks immediately before enqueueing that the head on GitHub is the head the approval covers. See the skill's [Approval](../../.agents/skills/orchestrate/SKILL.md#approval) and [Merge timing](git-workflow.md#merge-timing)                                        |
