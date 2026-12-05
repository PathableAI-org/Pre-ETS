# Git and pull request workflow

This guide tells humans and agents how to branch, review, and merge work on a delivery issue. A pull request should
carry one decision a reviewer can accept without also settling an unrelated decision. Line count is not the measure.
A long specification can be easier to review than a short change that mixes product scope, architecture, and
implementation.

A pull request run through the [orchestration loop](orchestration.md) aims at about 10 counted files and about 20 at
most. Hand-written files count; mechanical edits such as renames and import-line updates do not. Above about 20 the
lead proposes a split.

Accepted requirements and approved delivery plans stay authoritative. Spec Kit must not silently change them.
[Testing as evidence](testing/README.md) stays the authority for choosing and judging evidence. This guide owns
the Git and review boundaries around those processes.

## Risk

Process weight follows risk. Each delivery issue, and each pull request outside the requirements and delivery-plan
workflows, is placed on a **risk matrix** of three axes and one attribute. Together they decide which reviewers and
evidence the work needs. Whether the work adds behavior or fixes it inside an approved contract decides how many pull
requests it uses.

### The risk matrix

| Axis                   | Values                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reversibility          | **R1** two-way: a revert fully undoes it (code, docs, tooling, UI). **R2** costly: a migration with a tested down path, a configuration or flag change, a renamed internal contract others rely on. **R3** one-way: data dropped or transformed, data sent externally, PHI exposed, a public contract consumers rely on, an identifier or token format in use.                                                                      |
| Blast radius           | **B1** local: one module's internals. **B2** feature: one feature's users. **B3** cross-cutting: every user or tenant, such as authentication, sessions, tenant resolution, the request pipeline, shared domain types, and observability.                                                                                                                                                                                           |
| Data                   | **D0** none: docs, tooling, presentation-only UI, synthetic test fixtures. **D1** application data: tenant configuration, operational records, session or application state, with no personal identifiers. **D2** PII: identifies a person, not linked to services or health. **D3** PHI: links a person to services, disability, health, or case records, including exports. Data that passes through counts at its highest level. |
| Regulatory (attribute) | The linked requirements whose classification is `Regulatory` or `Security`, or whose ID is in the `HIPAA`, `SECURITY`, `SESSION`, or `TENANT` area, each as `ID (classification)`; otherwise `none`. It does not raise the data axis.                                                                                                                                                                                               |

### Floors and the classifier

`pnpm classify --base <rev> --head <rev> --task <task file> [--raise <value>,...]` prints, as JSON, each axis's
**floor** with its reasons, the regulatory attribute looked up from the task file's requirement IDs in
[`docs/requirements/`](../requirements/), and the final list of roles to start, as
[Required reviewers](#required-reviewers) describes. Without `--task`, `--requirements <ID,...>` gives the IDs and the
list is the one the floors require. It compares the head with its merge base, `<base>...<head>`. Its path and pattern
lists live in one file, [`scripts/risk/risk-paths.json`](../../scripts/risk/risk-paths.json), which this guide owns.
Change the lists there, in a pull request that says why. Test files and fixtures are ignored. The classifier reads these
lists from the checkout that runs it, which in the loop is the lead's clone at the head, so a change to
`risk-paths.json` is classified by its own edited lists. The lists set these floors:

- **Blast radius.** B3 for authentication, sessions, tenant resolution, configuration, the request pipeline,
  observability, and shared domain types under `packages/domain/src/`. B2 for frontend features, routes and providers,
  and backend modules and migrations. B1 otherwise.
- **Data.** D3 for the participant-record modules it lists, D2 for the identity modules (authentication and
  sessions), and D1 for `packages/backend/`, `packages/domain/`, tenant configuration, and frontend Server Actions and
  route handlers. D0 otherwise.
- **Reversibility.** R3 for a change to an observability module, and for added code in `packages/*/src/` that sets
  a telemetry attribute (a span or log annotation, span attributes, or resource attributes) or names a telemetry exporter,
  and for any added `preets.*` attribute key. Comment lines and span names alone do not count. R3 for every migration change:
  a migration that is destructive, removed, or renamed is one-way, and every other migration has no down path, because
  the repository's migrations are forward-only, as the
  [migrations README](../../packages/backend/migrations/README.md) sets out. R2 for configuration schemas and exported
  package types. R1 otherwise. A migration reaches R2 only once that README adopts a tested down path and the
  classifier learns it, in one pull request.

Before anything is built, `pnpm classify --paths <glob,...> [--head <rev>] --task <task file> [--raise <value>,...]`
(or `--requirements <ID,...>` in place of `--task`) predicts the same output for expected paths, with no diff. Each
pattern, with surrounding spaces and a leading `./` removed, is expanded against the files tracked at `--head` (default `HEAD`); a pattern
that names a tracked directory matches the files under it, and a pattern that matches none is taken as one new file at
that path, so a new `packages/*/package.json` is a new package. The output names the patterns under
`paths`, the expanded files under `files` in place of `base`, and the patterns taken as new files under `newFiles`, so a mistyped pattern shows, and lists under `notPredicted` the content signals only
a diff shows: telemetry attributes in added lines, destructive migration statements, new dependencies and new
entry-point exports. `--paths` and `--base` are mutually exclusive. [Intake](../../.agents/skills/orchestrate/intake.md)
runs it on the task file's `expected-paths` to decide which claims, procedure and plan-held items the task needs. The
prediction never replaces the diff-based run each review round, which stays the authority; a role the diff adds is
handled as [Recording and changing risk](#recording-and-changing-risk) says.

Some lists add a reviewer without setting a floor: the security paths, the UI paths, and the agent loop's own guardrails
(`agent guardrails`): the agent definitions in `.claude/agents/`, the role addenda in `.agents/roles/`, the loop's
profile `.agents/orchestration.yml`, the orchestrate skill (`.agents/skills/orchestrate/` and
its `.claude/skills/orchestrate` link), `.agents/agent-rules.md`, the classifier and task checks (`scripts/risk.ts`,
`scripts/risk/`, `scripts/task-checks.ts`, `scripts/task-checks/`, `scripts/classify.ts`, `scripts/check-task.ts`,
`scripts/git-access.ts`), `.claude/settings.json`, the pre-commit hook in `.husky/`, and the CI workflows in
`.github/workflows/`. A change to a guardrail reaches every later task, so it adds the architecture reviewer, as
[Required reviewers](#required-reviewers) lists.

The task, the maintainer, or the agent doing the work may raise any value above its floor, with a reason. Nobody
lowers a value below its floor. Rerun the classifier on every review round and paste its output in the round summary.

### Required reviewers

In the [orchestration loop](orchestration.md) the lead starts exactly the roles in the classifier's `required` list
in the first review round; the skill's [Round](../../.agents/skills/orchestrate/SKILL.md#round) step 3 sets which
roles a later round starts.
The classifier's code and tests in [`scripts/risk/`](../../scripts/risk/) decide that list; this section describes what
they decide, so a person can tell when each reviewer runs. The code reviewer and the scope reviewer always run, and the
others run on the final values, each a floor or a value raised above it:

| Reviewer     | Runs when                                                                                                                                                                                                                                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Security     | Data D2 or D3, regulatory not `none`, or a change to authentication, session, or tenant paths                                                                                                                                                                                                                            |
| Architecture | Blast radius B3, a change to the agent loop's guardrails, a new package, a new `package.json` dependency, or a new module exported from a package entry point                                                                                                                                                            |
| UX           | A change to UI paths under `packages/frontend/`                                                                                                                                                                                                                                                                          |
| Verifier     | Reversibility R3, blast radius B3, data D2 or D3, or regulatory not `none`                                                                                                                                                                                                                                               |
| Checker      | A change to the loop's guidance (`.agents/skills/orchestrate/`, its `.claude/skills/orchestrate` link, `.agents/agent-rules.md`, `.agents/roles/`, `.agents/orchestration.yml`, `.agents/verification-harness.md`, `.claude/agents/`) or to the [scenario procedure](orchestration-scenarios.md); it runs that procedure |

Given the task file and the raised values, the classifier adjusts the list in three ways: a value raised above its
floor adds the roles that value requires; a task with `no-behavior: yes` runs no verifier, and the output lists the
verifier as removed with its reasons; and the task file's `added-reviewers`, which a [task source](#task-sources) may
set for its tasks, are added, never removing one. Every role in the output carries its reasons.

### Process by risk

A task run through the loop is one pull request, whatever its risk. Risk decides the reviewers, listed under
[Required reviewers](#required-reviewers), and the evidence. Work with behavior whose final values are R3, B3, D2 or D3, or a
regulatory attribute other than `none` is **verifier-required** work, and its claims get a verification report.
[The verification harness](verification-harness.md#verification-by-risk) owns what the evidence contains and what the
verifier does for each case. Work with no behavior, such as refactors, documentation, and dependency
updates, uses normal CI and no verification report. Tooling that adds or changes what a command or script does is
behavior and carries a Procedure of commands ([Verification by risk](verification-harness.md#verification-by-risk));
a refactor of tooling that changes no command's behavior has no behavior. Requirements and delivery-plan changes are not classified. They
use their own workflows and land on `main` directly.

Pull requests and issues opened before the matrix use tiers. Read **High** as verifier-required,
**Standard** as other behavior, and **Light** as no behavior.

### Recording and changing risk

- The delivery issue's **Risk** section records each value, as the pull request body does. An agent drafting the
  issue proposes the values from the classifier's lists. The maintainer sets them when the issue is published.
- Every pull request body has a **Risk** section with one line per value: the final value, the classifier's floor,
  and a reason for anything above the floor. An R3 line names the irreversible change. For example:

  ```markdown
  ## Risk

  - Reversibility: R3 (floor R2) — drops the legacy `session_tokens` column; data not restorable
  - Blast radius: B3 (floor B3) — tenant resolution runs on every request
  - Data: D1 (floor D1) — tenant config only
  - Regulatory: PREETS-HIPAA-004 (Regulatory), PREETS-SESSION-002 (Security)
  ```

- Raising a value, or a floor that rises between rounds, is not a correction. It stops for the person only when it
  needs claims or plan-held items the [task file](../../.agents/skills/orchestrate/task-file.md) does not hold (for example the verifier
  becomes required, or a new telemetry attribute), which the person confirms there before they are implemented;
  otherwise the lead passes the raised value to the classifier in the next round and records it.
- Anyone, including an agent, may raise a value by recording the reason in the issue, or in the pull request when
  there is no issue.
- No one lowers a value below its floor. Changing a floor means changing `risk-paths.json` in its own pull request. A
  regulatory attribute cannot be set aside that way; it needs a feature-specific exception under the
  [constitution's governance](../../.specify/memory/constitution.md#governance).
- Risk is recorded in the Risk section, not a label. No `risk:` label is applied.

## Branches

A task run through the loop branches from current `origin/main` as `<type>/<short-slug>`, using its Conventional Commit
type. Do not put the GitHub issue number in the branch name; name the issue in the pull request title and body.

A [task source](#task-sources) may name its branches differently and hand the lead a branch that already exists.

## Task sources

A task source is a workflow that produces tasks for the [orchestration loop](orchestration.md). The loop knows a task
only by its [task file](../../.agents/skills/orchestrate/task-file.md). A source's section here, or the document it links to, owns how its tasks fill that file, as a
table of the values to write, so intake fills it without an interview. The sources are:

- [Spec Kit features](spec-kit-features.md): [how its tasks fill the file](spec-kit-features.md#loop-task-properties).

## Spec Kit features

How a Spec Kit feature runs as a specification task, an engineering-plan task and one task per implementation
slice, and how its tasks fill the task file, is in [Spec Kit features](spec-kit-features.md).

### Loop task properties

Moved to [Spec Kit features](spec-kit-features.md#loop-task-properties).

### Specification and plan tasks

Moved to [Spec Kit features](spec-kit-features.md#specification-and-plan-tasks).

### Implementation slices

Moved to [Spec Kit features](spec-kit-features.md#implementation-slices).

### Spec Kit branches

Moved to [Spec Kit features](spec-kit-features.md#spec-kit-branches).

## Approved stacks

A stack is used only with the person's approval, mainly to isolate generated or vendored churn from the change that
needs it. Each pull request targets the one below it, so a reviewer sees that layer's diff, and the pull requests are
linked with the stacks REST API (see [Working without GraphQL](working-without-graphql.md)). Each goes
through the [orchestration loop](orchestration.md) like any other pull request. Merge only after the person approves
and explicitly asks for it. Merging a stacked pull request also merges every open pull request below it, so those need
the same approval.

## Merge timing

An agent merges a pull request only when a person has approved it and explicitly asked for the merge. Passing checks
and Copilot comments do not approve a pull request. Merge with `gh pr merge --squash`, or with the merge routes in
[Working without GraphQL](working-without-graphql.md) where GraphQL is blocked.

The repository squash-merges with the pull request title as the commit subject and a blank body. The title is the
durable history. Put the rationale in the specification, plan, and evidence files. Two repository settings are
recommended and are not in force: store the pull request body as the squash message, and require one human approval
while dismissing stale reviews.

## Commits and pull request text

Use a Conventional Commit title:

```text
docs(spec): specify distributed application sessions for #218
docs(plan): plan distributed session contracts for #218
feat(session): establish distributed application sessions for #218
```

Specification and plan may use the Spec Kit commit hook. Its message style is Conventional Commits, so the commit
matches the decision rather than a fixed `[Spec Kit]` label. Implementation auto-commit is disabled. Make explicit
commits for coherent steps, for example a contract property, the behavior that satisfies it, composition, and the
end-to-end evidence. Fixup commits are acceptable before the first review, and only while this agent owns the branch
and no other work is based on the old commits. After review starts, add commits. The squash merge is what cleans
`main`.

Keep each new tool setup in its own focused commit with its configuration, lockfile updates, documentation, and
validation. Keep machine-local configuration and credentials out of commits.

Do not commit generated output, coverage, build directories, tool reports, critique transcripts, or temporary probes.
The Spec Kit auto-commit hook runs `git add .` immediately before committing. Remove those files, or keep them
ignored, before invoking the hook. Unstaging them does not keep them out of the commit.

Pull request bodies use the templates in `.github/PULL_REQUEST_TEMPLATE/`. A specification or plan pull request
associates the delivery issue with `Contributes to #N`. An implementation pull request uses `Closes #N` only when
its completion evidence satisfies that issue. None of these pull requests closes the issue merely by existing.

### Decisions for the reviewer

Every pull request body opens with a **Decisions for the reviewer** section, before the evidence. It names what a
person must actually decide to approve this pull request, so a long body or a stack approved together is not
approved without reading it:

- A first line naming the pull requests approved with this one, when a stack is approved or merged together.
- Then three to five bullets, each starting with one of these labels: **Tradeoff**, **Contract change**,
  **Accepted limitation**, **Beyond plan**, **Evidence substitution**, or **Outstanding manual check**. Each bullet
  says what was chosen or left undone and links where the full evidence is.
- Every `not established` or `blocked` result, accepted or approved limitation, library workaround, change beyond the
  plan's text, substituted observation, and manual check still waiting for a person appears there. Group related
  items rather than dropping one.
- More than five bullets usually means the pull request carries more than one decision. Consider splitting it.
- When there is nothing to decide, write `None: conforms to the approved specification and plan, with no
  limitations.` Do not use that line when the body below records a limitation.

The rest of the body is the evidence for those decisions. A worked example, from slice B of #157 (#406):

```markdown
## Decisions for the reviewer

Approve together with: #403, #404, #405, #407 (the stack merges together).

- **Accepted limitation, L-1 (#400):** `Modal` cannot be made non-dismissible. The workaround leaves a visible
  Close modal button that does nothing, an outside click can move focus to `body`, and the page has no `h1` while
  the modal shows. Re-run V-011, V-013, and V-014 when #400 lands.
- **Beyond plan:** the tab confirms again at the server's deadline, within 300 ms, which the B5 bound needs. No
  contract changes.
- **Evidence substitution:** the step 3 sequence in quickstart §B is produced with a renewal from a second browser,
  because a broadcast renewal reaches S2 and it never conceals.
- **Accepted limitation:** suspension is emulated with Playwright's clock and a visibility change, as
  `verification.md` "emulated freeze" approves, so the paint before script runs is not observed.
- **Outstanding manual check:** the screen-reader items in quickstart §B.6 need a person. V-019 to V-022 stay
  incomplete until slice C.
```

### Visual review

A pull request that changes what a user sees or how they interact links a **visual review page**: screenshots and GIFs
of the changed flow. It lets a person judge whether the change is the product they meant without reading code. It is
not evidence that the change is correct. It does not gate, and it does not replace the verification report or any
claim.

**When.** Publish one when the change adds or alters a page, flow, form, dialog, message, error or recovery page, or
focus and keyboard behavior that a user meets. Do not publish one for tests, tooling, documentation, refactors with no
visible change, or behavior observable only over HTTP or in telemetry.

**Attach** these, and nothing else:

- One GIF per changed user flow, from start to finish as a user does it. When the change affects focus or keyboard
  interaction, record a keyboard-only run.
- One screenshot of each distinct state the change produces or alters, such as success, a validation error, the
  recovery page, or an empty state.
- When the change alters existing UI, a "before" screenshot of each altered state, captured at the base revision,
  beside its "after".
- A caption for each item: the requirement ID and criterion it illustrates, or the documented contract the change
  stays inside when no requirement applies; the revision it was captured at; the synthetic tenant and fixture; and the
  viewport.
- For a criterion with an observability obligation, a short excerpt of the telemetry fact it names, with the query
  that found it, only when it helps a reviewer judge the change.

Keep the page small enough to take in within a couple of minutes.

**Keep transient,** and never upload: captures made while debugging, failed or intermediate attempts, Playwright
traces, raw logs, raw query output or telemetry dumps, captures of any revision other than the head and, for
"before" screenshots, the base, per-step captures beyond the states above, and transcripts.

**Capture** with Playwright against the application running locally at the pull request's head revision, using only
synthetic tenants and fixtures. Follow the steps of the requirements BDD scenarios that cover the change, and locate
controls by role and accessible name as those steps do. Reach every state through user interaction or the scenario's
own setup; never edit the page or inject state to stage one. Record video with Playwright and convert it to GIF with
`ffmpeg`, trimmed to the flow and kept under about 10 MB. Cloud agent images include `ffmpeg`; elsewhere, install it
with the system package manager. Use a 1280×800 viewport, and add a narrow one only when the
change targets layout at that size. Capture after the last push you are asking a person to review, and capture again
if a later commit changes what users see.

**Check for forbidden data** before publishing. Synthetic fixture names, emails, and page text are expected and
fine. Look at every image, frame, and excerpt for anything else: credentials, cookies, session references, tokens,
OIDC codes, state or nonces in URLs, fields, or developer tools; telemetry attributes that
[Observability's data classes](../observability.md#data-classes) forbid; and any real personal data or protected
health information, which must never appear. Recapture rather than redact.

**Publish.** A Claude Code session publishes the page as a private Claude artifact, one per pull request,
republishes it to the same link when it recaptures, and links it in the pull request body. The artifact belongs to the
account that ran the session, so share it with any other reviewer before asking for their review; whether and with
whom to share is that person's decision. A person, or an agent that cannot publish an artifact, attaches the same
images in the pull request body through GitHub's web editor instead. Never commit captures to the repository;
[the verification harness](verification-harness.md) keeps screenshots out of git.

## Review

Human review is the approval. Copilot advice is input to that review.

A pull request from the loop opens ready for review, because its reviews are done before it is pushed. Mark it draft
before a series of intermediate pushes such as CI fixes, then ready again once. The organization requests a Copilot
review on every push to a non-draft pull request and skips drafts. Use the repository's Balanced review effort. Do not
request a fresh review for a push that does not change a decision.

Path-scoped instructions in `.github/instructions/` set the review lens:

- Specification files: the delivery issue, accepted requirements, and delivery scope. Module design is out of scope.
- Plan and contract files: boundaries, public contracts, Effect shape, telemetry contract, slices, and evidence. Acceptance criteria stay as approved.
- Implementation files: conformance, tests, security, telemetry data classes, and unapproved contract drift.
- Every phase: the [Decisions for the reviewer](#decisions-for-the-reviewer) section is present and honest, and the
  Risk section matches the classifier's floors.

Respond to each Copilot finding as accepted, rejected with a reason, or waiting on a human decision. Do not apply
findings automatically.

The organization ruleset does not dismiss stale reviews. A rebase that leaves the diff unchanged can keep approval.
When a decision's content changes, name the changed decision and ask for review again. GitHub's merge rules remain
the authority for whether the pull request can merge.

## Checks

`main` requires these check names on every pull request:

- `CI / Quality`
- `CI / Build`
- `CI / Fallow`

The jobs always report those names. They skip expensive work when the changed paths do not need it, and a skipped
job still succeeds. Do not add a phase-specific required check. A workflow that does not run leaves a required check
pending. Do not add a structural validator for generated Spec Kit documents.

Requirements BDD stays on its nightly `main` run. An implementation pull request records the BDD command and result
it actually ran.

This is a public repository. Standard GitHub-hosted runner minutes are free. Copilot reviews spend AI credits, which
are not covered by that allowance. A Balanced review is the expensive part of an otherwise cheap documentation pull
request. Drafts and single review checkpoints are the cost control.

## Corrections

Change the earliest owning decision. A correction to an algorithm or private implementation is an implementation
change. A public signature, error contract, module boundary, telemetry contract row, or acceptance criterion belongs to
the plan or specification that owns it. A delivery-slice scope or accepted requirement belongs to the delivery-planning
or requirements workflow; stop the affected feature work.

When the pull request that owns the decision is still open, fix it through the [orchestration loop](orchestration.md).
When it is already on `main`, open a corrective pull request and leave the original squash commit in history. Report
which decisions changed, which downstream assumptions and public contracts are affected, which verification must be
repeated, and which earlier evidence no longer applies.

## Artifacts

Retain the decision record. Do not treat a merged feature specification or plan as a living description of the
system. Current behavior is the code together with the requirements register, delivery plans, and engineering docs
under `docs/`.

A pull request may change `specs/` only inside the one feature directory it belongs to, `specs/{number}-{slug}/`.
That includes a later correction whose pull request is for that same feature. Every other directory under `specs/`
is a historic artifact. Leave it unchanged when later code, requirements, or documentation move on. Do not revise
an old `plan.md`, `spec.md`, contract, research note, task list, or quickstart so it matches the current system.
When later work changes behavior, record the current behavior in `docs/`.

| Artifact                                                    | Treatment                                                                                                      |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `spec.md`, `verification.md`                                | Keep. Historical feature contract for that slice, subordinate to accepted requirements and the delivery issue. |
| `plan.md`, `contracts/*.md`, `research.md`, `data-model.md` | Keep. Historical architecture decision. Implementation must not silently rewrite it.                           |
| `quickstart.md`                                             | Keep. The plan records the execution mapping. Implementation adds results, conditions, and limitations.        |
| `checklists/requirements.md`                                | Keep with the specification pull request.                                                                      |
| `tasks.md`                                                  | Create on the first implementation branch. Leave it as history after merge. It is not an ongoing backlog.      |
| Critique transcripts                                        | Do not commit new transcripts. The review thread is the record. Transcripts already on `main` stay.            |
| Temporary probes and raw tool output                        | Do not commit. Summarize meaningful evidence with its conditions and limits.                                   |

## Working without GraphQL (cloud sessions)

Claude Code cloud sessions reach GitHub's REST API but not GraphQL. The REST and GitHub MCP tool replacements for
each step that needs GraphQL are in [Working without GraphQL](working-without-graphql.md).
