# Orchestration

A task runs in **one lead session**. A task is a delivery issue, part of one, a docs change, a task from a
[task source](git-workflow.md#task-sources), or a goal a person states. Whatever it starts as, the loop's only input is
its [task file](#task-file), which a separate intake step fills and the person confirms before anything is built.
Planning is out of scope: the lead does not specify or plan.

The lead hands the code to an **implementer** subagent, and a **checker** subagent with a fresh context runs the checks on
what the implementer built. The lead then runs each independent review as a **subagent** with a clean context. All of
this happens on local commits. The lead pushes and opens the pull request ready for review only when every review is
clean, and a person approves every pull request before it merges.

This document owns the reasons for the loop, its roles and their boundaries, the reviewers' scopes, the stop points, the
fixed Evidence section of a pull request body, its notifications, and the model and effort each role runs on, including
when the lead steps a role up. The `orchestrate` skill owns the procedure: intake, the round's steps, the task file,
request, brief and check request templates, and when the lead resumes an implementer or starts a fresh one. Each agent definition owns only
what its role does.

[Git and pull request workflow](git-workflow.md) owns risk, branches, merges and corrections.
[The verification harness](verification-harness.md) owns claims and the verifier's loop.
[Code review](code-review.md) owns the code reviewer's scope. This document does not restate them.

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
- **The loop never builds on scope the person has not confirmed.** The lead may write the file from the person's
  answers, and the person confirms the whole file once before anything is built. A file copied word for word from an
  issue or merged artifacts is already confirmed. Afterwards it changes only with the person's confirmation.
- **Person-confirmed content only.** Reviewers read the file as the statement of the task, so it never holds the
  lead's reasoning. The security reviewer does not read its claims, procedure or plan-held items.
- **It lives beside the unpushed commits,** at a gitignored path in the lead's clone, and survives what they survive.
  At push the lead pastes it into the pull request body, and a session in a fresh clone restores it from there.

### Task properties

The file's front matter carries the properties below. Each has a default. A **task source**, a workflow that produces
loop tasks, may set them for its tasks; its section under [Task sources](git-workflow.md#task-sources) gives the values.

| Property                | Default                                                    | When set                                                                                                                                                                                                                                                                                                                                              |
| ----------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Arrival branch          | None: the lead creates the branch                          | The lead works on the branch it is handed, which may already hold commits, and creates none.                                                                                                                                                                                                                                                          |
| Person-authored content | No: the implementer builds the task                        | The content on the branch is the person's. The lead does not write or regenerate it and runs no implementer build: a checker runs the checks, and the implementer fixes only mechanical check failures (formatting, links). Findings on the content go to the person, who revises the branch, and the lead reviews the new commits in the next round. |
| No behavior             | The task has behavior                                      | The task adds or changes no behavior, as [Process by risk](git-workflow.md#process-by-risk) describes. It runs no verifier, as [Required reviewers](git-workflow.md#required-reviewers) sets, and needs none of the items under [Claims](#claims).                                                                                                    |
| Approved items          | `person`: confirmed with the rest of the file              | `source`: the task carries its claims, manual procedure and plan-held items as already approved. They may be parts of claims, only some sections of a procedure, and may come with approved limitations on named claims. [Claims](#claims) sets what the file then holds.                                                                             |
| Added reviewers         | None: the classifier's `required` list as it stands        | The reviewers the source adds to the list. A source never removes one.                                                                                                                                                                                                                                                                                |
| Build step              | None: the brief says what to build                         | A command or skill the implementer runs as its build step. Its owner may keep some of its steps for the lead, and may say which commands the loop must not run.                                                                                                                                                                                       |
| Evidence-only commit    | Not allowed: any commit after the verified head is a round | One commit after the verified head that records execution results in the file the source names, as [One round](#one-round) sets.                                                                                                                                                                                                                      |

## Why subagents, not sessions

Earlier, each role ran as its own cloud session, started and briefed by an orchestrator session. That meant five or six
sessions per feature for a person to follow. Subagents give the same independence with one session:

- **Clean context.** A subagent started from a `.claude/agents/` definition begins with only its definition and the
  prompt it is given. It never sees the lead session's conversation. It is never a fork.
- **Fixed brief.** Each role's instructions live in its definition, with its model, effort and tools, and the fields the
  lead passes it are in the `orchestrate` skill's templates. The lead passes only those request fields, and never a
  description of the change, its intent, what to check or another reviewer's findings, because a reviewer handed the
  author's hypothesis tends to confirm it. Each definition tells its subagent to ignore anything else in the prompt.
- **Same model rules.** A definition's `model` and `effort` apply for the subagent's whole run, with no ceiling from the
  lead session's own model, so a reviewer runs on a stronger model than the one that wrote the code it reviews.
- **Same hooks and permissions.** The suppression and guardrail hooks and the permission rules in
  `.claude/settings.json` apply to subagents' tool calls as to the lead's.
- **Replies only.** Every subagent replies to the lead session and nothing else. None writes a git note or posts a
  record, note or finding on GitHub: pull request comments are never a channel between roles. The lead answers each
  finding itself, and writes the pull request body for the human reviewer.

## Roles

One lead, one writer. Exploration and verification may run in parallel.

| Role                   | Runs as                                                                           | Writes                                                                |
| ---------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Lead                   | The one session for the task                                                      | Branches, commits, briefs, lead-written code, push, pull request body |
| Implementer            | [`implementer`](../../.claude/agents/implementer.md) subagent                     | Uncommitted edits in the lead's working tree, for one delegated task  |
| Checker                | [`checker`](../../.claude/agents/checker.md) subagent                             | Nothing but build output; its reply only                              |
| Code reviewer          | [`code-reviewer`](../../.claude/agents/code-reviewer.md) subagent                 | Its reply only                                                        |
| Scope reviewer         | [`scope-reviewer`](../../.claude/agents/scope-reviewer.md) subagent               | Its reply only                                                        |
| Security reviewer      | [`security-reviewer`](../../.claude/agents/security-reviewer.md) subagent         | Its reply only                                                        |
| Architecture reviewer  | [`architecture-reviewer`](../../.claude/agents/architecture-reviewer.md) subagent | Its reply only                                                        |
| UX reviewer            | [`ux-reviewer`](../../.claude/agents/ux-reviewer.md) subagent                     | Its reply, and a private screenshots page                             |
| Verifier               | [`verifier`](../../.claude/agents/verifier.md) subagent                           | Its reply, and a private screenshots page for visual claims           |
| Lookups                | A read-only subagent, or the built-in Explore agent                               | Its reply only                                                        |
| Drift review           | Its own scheduled or person-started session, outside any task                     | Drift issues                                                          |
| Guidance retrospective | Its own scheduled or person-started session, outside any task                     | Guidance issues                                                       |

The reviewers and the verifier are read-only on every branch. Each works in its own detached worktree of the lead
session's clone, at the local SHAs it was given. The implementer is the one subagent that edits files, and only as
[Delegating implementation](#delegating-implementation) allows. The checker runs in the lead's working tree, because it
checks uncommitted work, but writes only build output and its own scratchpad.

Which reviewers run is the classifier's `required` list on the final risk values, as
[Required reviewers](git-workflow.md#required-reviewers) sets, with its two adjustments (no verifier for a task with no
behavior; the reviewers a task source adds). The code reviewer and the scope reviewer always run.

### Reviewer scopes

**Code reviewer.** [Code review](code-review.md) owns its scope. It also absorbs test-quality review: whether
each test would fail for the defect it names.

**Scope reviewer.** It reads the task file and checks the change against it: nothing beyond the outcome and exclusions, and
every acceptance criterion covered. Its findings are advisory.

**Security reviewer.** Personal and health information flow, authentication and authorization, tenant isolation,
sessions, forbidden data in logs and telemetry, injection, and secrets. It also covers migration data safety: what a
migration reads, drops or transforms, and whether it can lose or expose data.

**Architecture reviewer.** System fit: the dependency direction between packages and modules, whether a new public seam,
abstraction or package is justified, whether the complexity is proportionate to the outcome, whether a simpler existing
pattern is available, and fit with the owning documents such as [Effect guidance](effect-guidance.md),
[domain persistence](../domain-persistence.md) and [multi-tenancy](../multi-tenancy.md), including one owner per decision
in documents: a rule restated in a second document is a finding. Line-level duplication,
readability and test quality stay with the code reviewer.

**UX reviewer.** It gets the running app's URL, a test user's credentials, and the user flows taken from the task's
acceptance criteria, never a change description. It drives Playwright Chromium through each flow: the happy path, error
and empty states, keyboard-only use, and a 375 px viewport. It judges blind first, then against the intent. It publishes
a private page of screenshots, keeping Playwright traces transient as [Visual review](git-workflow.md#visual-review)
requires, and its findings use the code reviewer's severities. It walks the base too
only when the task changes an existing flow. It uses synthetic seeded data only. Visual design-system styling is out of
scope.

**Verifier.** It works from numbered claims and runs the app, its telemetry and the browser, as
[the verification harness](verification-harness.md) sets out. It absorbs telemetry and observability review and the
requirements and BDD evidence. Every irreversible change gets one claim, for example a migration run against seeded data
and checked, or an exporter observed sending only allowed attributes.

### Claims

A task with behavior needs these in its [task file](#task-file), confirmed with it before implementation:

- for a feature, its agent-executable manual procedure ([Principle V](../../.specify/memory/constitution.md));
- when the verifier is required, numbered claims, each with its observation and evidence channel, plus one per
  irreversible change;
- its plan-held items: any telemetry contract rows (signal, attributes, allowed data classes), client-component reason
  ([Principle IV](../../.specify/memory/constitution.md)) and new public signature the task needs.

A task with none of these, such as a docs or tooling change, has nothing to approve. A task whose
[approved items](#task-properties) come from its source holds only what is assigned to it: its claims or claim parts
(not whole claim IDs when only a part is assigned), the limitations approved for them, the assigned sections of the
manual procedure (not a whole feature procedure), and its telemetry rows and public signatures, copied or named by the
document that holds them. When it needs an item its source lacks, that is a
[correction](git-workflow.md#corrections), not a new approval.

## One round

The `orchestrate` skill's [Round](../../.agents/skills/orchestrate/SKILL.md#round) owns the procedure of each step.

1. **Build.** The implementer builds, and a fresh checker checks, through the loop in
   [Delegating implementation](#delegating-implementation).
2. **Classify.** The lead commits locally and runs `pnpm classify` on the local base and head, and pastes its output in
   the round summary. Nothing is pushed yet.
3. **Review.** The required reviewers run on the local head, each in a fresh context with only its request fields, as the
   skill's [requests](../../.agents/skills/orchestrate/review.md#requests) list them. The code, scope, security and
   architecture reviewers run in parallel and read the local commits (`git diff <base>...<head>`). When the verifier or
   the UX reviewer is required, or a feature's procedure falls to a checker, the lead first brings up the services with
   `pre-ets-setup services` and runs the head as [Running the head](#running-the-head) sets out. The verifier and the UX
   reviewer then observe it in parallel, each with its tenant host and user from the tracked realm, and a checker runs the procedure
   against it. Every procedure check must pass before the push; a procedure checker's failure goes through step 1 like
   any checker failure (fix, fresh checker, then a review round on the fix commits). Then the lead ends its turn; each subagent's completion wakes it.
4. **Answer.** The lead answers every finding with a fix, which goes through step 1, or a written justification. The
   [stop points](#stop-points) end the loop for the person.
5. **Push.** When the loop is clean, the lead pushes, opens the pull request ready for review, and watches CI.
6. **Hand off.** The lead notifies the person, who reviews and merges, or asks the lead to merge after approving the
   current head.

The approved manual procedure is run by the verifier when it is required, and walked by the UX reviewer for frontend UI.
Otherwise the lead runs the committed head in the review step and starts a checker with `procedure`, `app` (URL), `tenant`
and `credentials`. That checker runs only the procedure against the lead's instance; the feature's BDD and module tests run in step 1's
checks, as `pnpm test:bdd` starts its own app.

A task whose source permits an [evidence-only commit](#task-properties) may add one commit after the verified head that
records execution results in the file the source names, and nothing else; it needs no new verification or review
round, and the Evidence section's `Verified SHA:` names the verified head.

The implementer and the checker may run the app themselves when their brief asks or debugging needs it. They must stop
what they started and report it. During reviews only the lead runs the app. Repeat rounds review only what changed
since the last round.

### Running the head

The lead starts one instance of the committed head from a detached worktree, in the background, with the settings in
[the verification harness's Environment](verification-harness.md#environment). The verifier and the UX reviewer observe
that one instance in parallel, each with its own tenant and test user. The Environment owns the instance's UUID, and
[Observation](verification-harness.md#observation) owns how each observer attributes its evidence.

## Delegating implementation

The lead runs on a more expensive setting than the implementer and the checker start on, as
[Models and effort](#models-and-effort) sets them, so it spends that on judgment and hands the code to cheaper
subagents. Smaller models do well on work whose scope is clear and less well on work that is ambiguous, so the lead
first makes the work clear, then delegates it:

- The lead **diagnoses and decides**: it reads the task and the failing checks, settles the approach within the task's
  scope, and writes the brief.
- The `implementer` **edits and builds**.
- The `checker` **checks**, always with a fresh context separate from the edit and build, so the code is never judged
  only by the context that wrote it.

The lead keeps:

- the pull request body and the answers to reviewer findings. Once it has decided a fix, it hands that fix over as a
  task.
- diagnosis and design: anything whose approach is still open, or that needs a judgment the lead has not made yet. It
  settles these before briefing, not by handing over an open task.

Everything the lead does not keep is delegated, with two exceptions. The lead may take a task back and write it itself at
any step of [the ladder](#the-ladder). And it may write an edit so small that its brief would be at least as long as its
diff, such as a one-line fix it has already decided. It names that edit in its round summary, for example
`Lead edit: one-line import fix in domain index (brief longer than diff)`. Code the lead writes, whether it keeps it,
takes it back or makes a small edit, still goes through a fresh checker; nothing skips the check step.

The implementer is not an independent check, so it gets the full decided task in the skill's
[implementer brief](../../.agents/skills/orchestrate/build.md#implementer-brief). The checker is the independent
check, so it gets only the [check request](../../.agents/skills/orchestrate/build.md#check-request). The skill's
[Round](../../.agents/skills/orchestrate/SKILL.md#round) runs the loop between them, and its
[Resume or start fresh](../../.agents/skills/orchestrate/build.md#resume-or-start-fresh) says when the lead resumes an
implementer.

## Stop points

The lead session stops, notifies the person and waits at these points:

- The pull request is ready for review. A person reviews and approves every pull request, and merges it or asks the
  lead to. The person's approval is the only gate.
- The [task file](#task-file) needs the person's confirmation: once at intake, when the lead wrote or drafted any of
  it, and again when a round shows it needs scope, a claim or a plan-held item it does not hold. A file filled word
  for word from its issue or task source does not stop.
- The counted files are estimated above about 20. The lead proposes a split.
- A round ends with a code, security, architecture, UX or verification finding open as blocking in round three or
  later, whether new or carried, so a pull request never enters a fourth round for a blocking finding without the
  person. Scope findings are advisory: they never hold the push by severity and never trigger this stop, but the lead
  answers each one. The lead sends the open findings and the options it sees.
- A blocking finding whose fix needs a design trade-off, or that sets two documented guarantees against each other. The
  lead stops when it first appears, with options, instead of trying fixes round by round.
- A correction under the [corrections table](git-workflow.md#corrections), or a delivery-scope or requirement
  discovery.
- A check that still fails after the implementer has worked on it at the ceiling of [the ladder](#the-ladder) and the
  lead has taken it back. The lead sends the checker's report and what it tried.
- A subagent that failed or hit a usage limit twice in a row.
- A forbidden-data finding.

[Recording and changing risk](git-workflow.md#recording-and-changing-risk) owns the rule for raising a risk value, or a
floor that rises between rounds. A delivery-scope or requirement discovery and a correction stay stops.

Approval reaches the lead session as the person's message or an approving review on the pull request. The lead merges
only when a person has asked it to, after approving the current head, as [Merge timing](git-workflow.md#merge-timing)
allows, and never enables auto-merge.

## Callers

A lead is usually started by a person in its conversation. A **caller** is another session or a workflow that starts the
lead, handing it the task file (or the text to write it from) and the command, with no person in the lead's
conversation.

With a caller, everything the loop sends to the person goes to the caller: the reviewer list at Start, each stop point
with its open findings and options, the notifications and the hand-off. The lead sends them by the channel it was
started through (in a cloud child session, a message to the parent session) and waits for the caller's answer as it
would for the person's.

What only a person decides stays a person's: confirming the task file or a change to it, approving the pull request and
asking for a merge. A caller relays the person's answer and never gives one itself. A relayed answer names the
person and quotes their words, and the lead acts on no answer without them. A relayed approval of the pull request also
names the head SHA the person approved, and the lead merges on it only when that is the current head. Where a person is
in the conversation, "the person" means that person.

## Defects found along the way

Any agent, the lead session or a subagent, that finds a defect unrelated to the change it is working on files a bug
issue for it and carries on. It does not fix it in the current pull request, and does not report it as a finding on that
pull request. A defect is unrelated when the base branch already has it and the current change neither causes it nor
touches the code that shows it.

1. **Confirm it.** Reproduce it at the base SHA or on `main`: a command, a test, or a measurement. Drop anything that
   cannot be reproduced.
2. **Look for an existing issue.**
   `gh api -X GET search/issues -f q='repo:PathableAI-org/Pre-ETS is:issue is:open <key words>'`. When one matches, add
   a comment with the new evidence instead of filing.
3. **File it** with `gh api repos/{owner}/{repo}/issues -f title=… -f body=…` and the `bug` label plus one area label
   that exists, for example `tooling`, `observability` or `effect`. Do not invent a label. The title is
   `bug(<area>): <plain sentence>`. The body gives:
   - **Observed** and **Expected**
   - **How to reproduce**, and the SHA it was seen on
   - **Proposed risk values**, for the maintainer to set; do not add a `risk:` label
   - **Found by**: the role and the pull request or branch it was working on
4. **Mention it** in the subagent's reply, or the lead session's round summary, by issue number. The lead never adds the
   defect to the current pull request's scope.

Filing a bug issue is the one GitHub write every role in this orchestration may make. It needs no additional approval,
because an issue changes no code. Use only synthetic content in the issue. End the issue body with the Claude Code
footer.

## Concurrency

- **One lead session per task,** and one task per lead session. A person may run several lead sessions on unrelated
  tasks; they share the person's usage limits.
- **One writer.** Only the lead session commits to and pushes the task's branch. The implementer and the checker work in
  the lead's working tree, as [Roles](#roles) describes, only while the lead waits on them. Other subagents write only
  private pages and files in their own scratchpad.
- **Shared hot spots** such as the [AGENTS.md](../../AGENTS.md) routing table, root `package.json` scripts,
  `packages/domain/src/index.ts`, `packages/frontend-services/src/index.ts`,
  [`scripts/risk/risk-paths.json`](../../scripts/risk/risk-paths.json) and [Git workflow](git-workflow.md): two lead
  sessions editing one of them should expect a merge conflict, and the second resolves it by merging `origin/main`.
- **No polling.** The lead runs long commands and subagents in the background and ends its turn; it is woken when they
  finish. While waiting on CI or a person, it schedules at most one check-in about two hours out (`send_later` in cloud
  sessions) and does not reschedule it as a loop.
- **Short lookups stay with the lead.** It runs a short lookup itself, such as a git or `gh` command or a quick read of
  a check's output while diagnosing, in the background when it is long. A lookup subagent is for reading and digesting a
  lot of material, because every subagent pays a fixed cost to start a fresh context. The edit, build and check loop is
  not a lookup: it goes to the implementer and the checker.
- **Stop-hook reminders.** A Stop-hook reminder about uncommitted or unpushed work while a subagent is running is not a
  reason to commit or push early. The lead says so and ends its turn.

## Other agents and Copilot

The loop runs only in Claude Code, because the project's hooks and the permission rules in `.claude/settings.json` run
only there. Codex and Cursor stay available to a person outside the loop. Their work enters it only as local commits
that a Claude Code lead session sends through the reviewers before it pushes.

Copilot's pull request review stays advisory, on its [path-scoped lenses](../../.github/instructions/). It is not a
gate. The lead answers each Copilot finding as [Git workflow's Review](git-workflow.md#review) says, and never passes
Copilot's comments to a subagent. A person may ask the lead to wait for a Copilot review before handing off.

## Notifications

The lead session sends a push notification when:

- it reaches a stop point: a pull request ready for review and merge, an escalation or a decision
- it is blocked, or a subagent failed or hit a usage limit

A notification reaches a phone only while the session has Remote Control connected. Each message is one line that leads
with what to act on. Every notification that waits on the person ends with the open decisions: each question put to the
person and not yet answered.

## Evidence section

Every pull request body the loop opens carries an **Evidence** section in this fixed format, so the
[guidance retrospective](guidance-retrospective.md) can read it:

````markdown
## Evidence

Risk: floors R2 B3 D1, required: code, scope, security, architecture, verifier
Checker: final pass green on <short SHA>
Procedure: <verifier, UX reviewer or checker> <result>, or not a feature
Reviews: code, scope, security, architecture, verifier; 2 rounds

| Reviewer | ID  | Severity | Closure    | Summary                                        |
| -------- | --- | -------- | ---------- | ---------------------------------------------- |
| code     | C-1 | blocking | fixed      | Retry loop never exits on a closed connection  |
| scope    | S-1 | advisory | justified  | Extra helper is needed by the second criterion |
| copilot  | P-1 | advisory | filed #412 | Unrelated naming drift in an old module        |

Classifier:

<details>
<summary>pnpm classify</summary>

```json
{ "...": "the final classifier output" }
```

</details>

Approved claims: in the task file, under Scope

Claims (when the verifier ran):

| Claim | Result      | Evidence                                  | Limits                          |
| ----- | ----------- | ----------------------------------------- | ------------------------------- |
| V-001 | established | Trace and screenshot of the saved record  | Seeded tenant only              |
| V-002 | blocked     | Exporter not reachable in the local stack | Not observed; see the Decisions |

Telemetry rows: <row: present | missing | violated, one per approved row>
Verified SHA: <full SHA>
Forbidden data observed: none

Step-ups: implementer, round 2, did too little (skipped a file the brief named), sonnet/low → sonnet/medium
Lead edits: one-line import fix in domain index (brief longer than diff)
Stops for the person: none
````

- The first line gives the final classifier floors and the `required` list. The `Classifier:` block holds the final
  `pnpm classify` JSON, collapsed.
- The next lines give the final checker pass, who ran the procedure (verifier, UX reviewer or checker) and its result or
  `not a feature`, and the reviewers run with the round count.
- The table has one row per finding. Severity is `blocking` or `advisory`. Closure is `fixed`, `justified`,
  `withdrawn`, or `filed #<n>`. Copilot's findings are rows too, with reviewer `copilot`.
- `Approved claims:` points to the [task file](#task-file), which the body's Scope section carries whole (Authority
  in a template without Scope): its Claims, Procedure and Plan-held items sections are what the person approved.
- The `Claims` table, `Telemetry rows:`, `Verified SHA:` and `Forbidden data observed:` appear only when the verifier ran, after the
  findings table. Claims are V-numbered. [The verification harness](verification-harness.md#verification-by-risk) owns
  what the claims contain; this document owns where they sit.
- `Step-ups:` has one entry per step-up: role, round, cause, and from → to. It reads `none` when there were none.
- `Lead edits:` names each small lead edit, or `none`.
- `Stops for the person:` names each stop and its outcome, or `none`.

## Models and effort

This table is the one place a role's model and effort are set. The agent definitions carry them in their frontmatter;
change a row and its definition together.

The roles split three ways. Work whose scope is unclear goes to the lead on Opus. Work that only judges runs on Opus at
`high`, a fixed setting, except the verifier, which observes a running system and starts at `medium`. Work whose scope
is clear goes to Sonnet or Haiku and starts low: Sonnet does work written to a brief, and Haiku does lookups.

| Role                                                 | Model                                                                     | Effort   | Steps up                                                                      |
| ---------------------------------------------------- | ------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------- |
| Lead                                                 | `claude-opus-5-5`                                                         | `medium` | No; a person sets it                                                          |
| Implementer                                          | `sonnet` (`claude-sonnet-5-5`)                                            | `low`    | On a [failed round](#which-roles-step-up), effort only: `medium`, then `high` |
| Checker                                              | `sonnet` (`claude-sonnet-5-5`)                                            | `medium` | After a [failed run](#which-roles-step-up), once, to `high`                   |
| Code, scope, security, architecture and UX reviewers | `opus` (`claude-opus-5-5`)                                                | `high`   | No; [fixed](#which-roles-step-up)                                             |
| Verifier                                             | `opus` (`claude-opus-5-5`)                                                | `medium` | After a [failed run](#which-roles-step-up), to `high`                         |
| Lookups                                              | `claude-haiku-5-5`, or `claude-sonnet-5-5` when the lookup needs judgment | `low`    | No                                                                            |
| Drift review, guidance retrospective                 | `claude-opus-5-5`                                                         | `high`   | No                                                                            |

Set effort explicitly. `claude-opus-5-5` defaults to `medium`. A person starts the lead session at its row:
`claude --model claude-opus-5-5 --effort medium`, or the model and effort pickers in the app.
`CLAUDE_CODE_EFFORT_LEVEL` overrides session, skill and subagent effort; it must not be set in a lead session's shell.

### Stepping up

A role that starts low is raised only when a result shows it needs more. The lead first asks why the result missed,
because the answer decides what to change:

| Cause               | What it looks like                                                                                   | What the lead changes                |
| ------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------ |
| The brief was wrong | Missing context, an unclear task, the wrong files named, the build left out                          | The brief; the model and effort stay |
| It did too little   | Skipped a file, skipped the build, stopped early, ignored a rule the brief stated                    | Effort, one step                     |
| It knew too little  | The wrong approach, a misunderstanding of the system, the same mistake again after effort was raised | The lead takes the task back         |

For the implementer there is no model step. A brief that was wrong is rewritten, too little raises effort, and too
little knowledge ends the ladder.

#### Which roles step up

- **The implementer** steps up on a failed round: a blocking finding or a failed claim in code it wrote, or the same
  checker failure surviving two of its fixes, which moves it on its next run in the same round. A different finding in
  each round, or a checker failure it fixes, is ordinary work and does not count.
- **The checker** steps up after a failed run: the subagent errors, returns no usable report, or reports a check it did
  not run. A failing check is a result about the code, not a failed run. It steps up once, to `high`, on the next
  checker the lead starts.
- **The verifier** steps up after a failed run: the subagent errors, returns no reply, or returns one the lead cannot
  use. A failing claim, or a head that does not build, is a result about the code, not a failed run.
- **The reviewers** (code, scope, security, architecture and UX) never change. A review that does too little passes what
  it should have flagged, and no failed round ever shows it, so reviewers stay at their row. A reviewer run that errors
  is rerun at the same setting.

#### The ladder

For the implementer, within the three rounds before the [stop point](#stop-points). Each step-up moves it one rung, so it
can reach the ceiling before review round 3:

1. **First rung:** its row, `sonnet` at `low`.
2. **Second rung:** `sonnet` at `medium`.
3. **Third rung:** `sonnet` at `high`, the ceiling.
4. **Past the ceiling:** the lead takes the task back, and the [stop points](#stop-points) apply.

The checker and the verifier take their one step on the next run of the same round. The lead never steps a role down
within a task.

The lead sets a step with the Agent tool's `model` and `effort` parameters, which override the definition for that run.
This section is the instruction that allows those parameters, and only for the roles and steps above. The lead writes
each step in its round summary and in the [Evidence section](#evidence-section), for example
`Step-up: implementer, round 2, did too little (skipped a file the brief named), sonnet/low → sonnet/medium`.

### Revisiting the table

Revisit a row when these measures move, read from the pull request bodies' [Evidence sections](#evidence-section):

- verification rounds to a passing result
- reviewer findings fixed versus justified or withdrawn
- defects that escaped to `main` or were first found in human review
- usage-limit pressure: subagents or lead sessions stopped by limits
- review rounds per pull request
- reviewer cost per round, in tokens from each subagent's completion
- checker passes per commit
- step-ups per role and their causes. A role that steps up in most tasks starts too low; raise its row. A brief that
  keeps being the cause means the implementer brief needs work, not a stronger setting

## Transition

On 2026-11-30 this loop replaced the session process, and the old process was retired once no open stack remained.
Every task now runs through the loop.

## Wrap-up

When the pull request has merged, the lead session removes any worktree it or its subagents left behind and summarizes
the review results and checks. It names the [drift review](drift-review.md#areas) areas the merged diff touched, by
matching its changed paths against each area's pathspecs, so a person can choose whether to review one early. It files
nothing.

## Decisions

The maintainer decided these on 2026-11-30. Change one by editing its row and the documents it links in the same pull
request.

| Decision                           | Outcome                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit of work                       | Decided 2026-11-30; scope rule changed 2026-12-01. One lead session per task. The task is defined before the loop starts, in its task file; the lead may write that file from the person's answers but never builds on scope the person has not confirmed, and splits above about 20 counted files                                                                                                |
| Roles, models and effort           | Decided 2026-11-30. The roles and settings in [Models and effort](#models-and-effort); the implementer steps up on effort only and then the lead takes it back; reviewers never step up                                                                                                                                                                                                           |
| Reviewer scopes                    | Decided 2026-11-30. Security folds in migration data safety; architecture judges system fit; UX drives the running app from the task's acceptance criteria; the verifier absorbs telemetry review and requirements evidence ([scopes](#reviewer-scopes))                                                                                                                                          |
| Risk matrix and classifier         | Decided 2026-11-30. [Git workflow](git-workflow.md#risk) owns the matrix, the floors, `pnpm classify` and the required reviewers; the loop runs the classifier's `required` list                                                                                                                                                                                                                  |
| Round                              | Decided 2026-11-30. Build and check, classify, review on the local head (one shared instance, each observer attributed by its own traces), answer, push and open ready for review, hand off ([One round](#one-round), [Running the head](#running-the-head))                                                                                                                                      |
| Local review, replies only         | Decided 2026-11-30. Every review runs on local commits before the first push and replies to the lead only; no git notes and no pull request comments between roles                                                                                                                                                                                                                                |
| Evidence section                   | Decided 2026-11-30. A fixed format in every pull request body: one row per finding, the final classifier JSON, and a Claims table when the verifier ran, so the guidance retrospective can read it ([Evidence section](#evidence-section))                                                                                                                                                        |
| Task file and intake               | Decided 2026-12-01, replacing the claims file and both early stops. One task file is the loop's only input. Intake fills it, grilling when the task is not ready, and one confirmation covers scope, claims, procedure and plan-held items; the pull request body carries it after push ([Task file](#task-file), [Claims](#claims))                                                              |
| Task properties and task sources   | Decided 2026-11-30; restated without naming a source on 2026-12-01. The loop knows a task only by its properties, and a task source owns how it sets them. A source that plans a feature in phases runs each phase as its own one-pull-request loop task from main, never combined; no stack without approval ([Task properties](#task-properties), [Task sources](git-workflow.md#task-sources)) |
| Review rounds and stop points      | Decided 2026-11-30. Repeat rounds review only what changed; scope findings are advisory; a blocking finding open in round three, or one needing a design trade-off, stops for the person ([Stop points](#stop-points))                                                                                                                                                                            |
| Defects found along the way        | Decided 2026-11-30. An unrelated defect becomes a filed bug issue, never a finding on the pull request                                                                                                                                                                                                                                                                                            |
| Agent merge and ready              | Decided 2026-11-30. An agent merges only when a person asks after approving the current head; auto-merge stays denied. Pull requests are created ready, or marked ready again after a draft, with no gate                                                                                                                                                                                         |
| Person's approval is the only gate | Decided 2026-11-30. The pull request opens ready for review once the reviews are clean; no hook gates it                                                                                                                                                                                                                                                                                          |
| Stacks only with approval          | Decided 2026-11-30. A stack is used only with the person's approval, mainly to isolate generated or vendored churn                                                                                                                                                                                                                                                                                |
| Copilot advisory                   | Decided 2026-11-30. Copilot's review is advisory and is never forwarded to a subagent                                                                                                                                                                                                                                                                                                             |
| Transition                         | Decided 2026-11-30. The loop replaced the session process, which was retired with no open stacks remaining ([Transition](#transition))                                                                                                                                                                                                                                                            |
| Constitution 1.6.0                 | Decided 2026-11-30. The constitution's Development Workflow steps describe the loop; stacks only with approval. Principle clarifications: the manual procedure and plan-held items (telemetry rows, client-component reasons, new public signatures) are recorded with the loop task's approved claims; 1.8.0 lets the lead write scope the person confirms                                       |
