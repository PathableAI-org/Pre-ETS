# Risk

Read this when a step needs the risk matrix: at [intake](intake.md), when you run or read `pnpm classify`, and when
you fill the pull request's Risk section. It owns the risk matrix, the classifier's floors, the required reviewers,
process by risk, and recording and changing risk.

Process weight follows risk. Each spec or child issue, and each pull request outside the requirements workflow and
the plugin planning flows, is placed on a **risk matrix** of three axes and one attribute. Together they decide which
reviewers and evidence the work needs. Whether the work adds behavior or fixes it inside an approved contract decides
how many pull requests it uses.

## The risk matrix

| Axis                   | Values                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reversibility          | **R1** two-way: a revert fully undoes it (code, docs, tooling, UI). **R2** costly: a migration with a tested down path, a configuration or flag change, a renamed internal contract others rely on. **R3** one-way: data dropped or transformed, data sent externally, PHI exposed, a public contract consumers rely on, an identifier or token format in use.                                                                      |
| Blast radius           | **B1** local: one module's internals. **B2** feature: one feature's users. **B3** cross-cutting: every user or tenant, such as authentication, sessions, tenant resolution, the request pipeline, shared domain types, and observability.                                                                                                                                                                                           |
| Data                   | **D0** none: docs, tooling, presentation-only UI, synthetic test fixtures. **D1** application data: tenant configuration, operational records, session or application state, with no personal identifiers. **D2** PII: identifies a person, not linked to services or health. **D3** PHI: links a person to services, disability, health, or case records, including exports. Data that passes through counts at its highest level. |
| Regulatory (attribute) | The linked requirements whose classification is `Regulatory` or `Security`, or whose ID is in the `HIPAA`, `SECURITY`, `SESSION`, or `TENANT` area, each as `ID (classification)`; otherwise `none`. It does not raise the data axis.                                                                                                                                                                                               |

## Floors and the classifier

`pnpm classify --base <rev> --head <rev> --task <task file> [--raise <value>,...]` prints, as JSON, each axis's
**floor** with its reasons, the regulatory attribute looked up from the task file's requirement IDs in
[`docs/requirements/`](../../../docs/requirements/), and the final list of roles to start, as
[Required reviewers](#required-reviewers) describes. Without `--task`, `--requirements <ID,...>` gives the IDs and the
list is the one the floors require. It compares the head with its merge base, `<base>...<head>`. Its path and pattern
lists live in one file, [`scripts/risk/risk-paths.json`](../../../scripts/risk/risk-paths.json), which this reference owns.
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
  [migrations README](../../../packages/backend/migrations/README.md) sets out. R2 for configuration schemas and exported
  package types. R1 otherwise. A migration reaches R2 only once that README adopts a tested down path and the
  classifier learns it, in one pull request.

Before anything is built, `pnpm classify --paths <glob,...> [--head <rev>] --task <task file> [--raise <value>,...]`
(or `--requirements <ID,...>` in place of `--task`) predicts the same output for expected paths, with no diff. Each
pattern, with surrounding spaces and a leading `./` removed, is expanded against the files tracked at `--head` (default `HEAD`); a pattern
that names a tracked directory matches the files under it, and a pattern that matches none is taken as one new file at
that path, so a new `packages/*/package.json` is a new package. The output names the patterns under
`paths`, the expanded files under `files` in place of `base`, and the patterns taken as new files under `newFiles`, so a mistyped pattern shows, and lists under `notPredicted` the content signals only
a diff shows: telemetry attributes in added lines, destructive migration statements, new dependencies and new
entry-point exports. `--paths` and `--base` are mutually exclusive. [Intake](intake.md)
runs it on the task file's `expected-paths` to decide which claims, procedure and plan-held items the task needs. The
prediction never replaces the diff-based run each review round, which stays the authority; a role the diff adds is
handled as [Recording and changing risk](#recording-and-changing-risk) says.

Some lists add a reviewer without setting a floor: the security paths, the UI paths, and the agent loop's own guardrails
(`agent guardrails`): the agent definitions in `.claude/agents/`, the role addenda in `.agents/roles/`, the loop's
profile `.agents/orchestration.yml`, the orchestrate skill (`.agents/skills/orchestrate/` and
its `.claude/skills/orchestrate` link), `.agents/agent-rules.md`, the classifier and task checks (`scripts/risk.ts`,
`scripts/risk/`, `scripts/task-checks.ts`, `scripts/task-checks/`, `scripts/classify.ts`, `scripts/check-task.ts`,
`scripts/git-access.ts`), the merge-command hook in `scripts/claude/`, `.claude/settings.json`, the pre-commit hook in `.husky/`, and the CI workflows in
`.github/workflows/`. A change to a guardrail reaches every later task, so it adds the architecture reviewer, as
[Required reviewers](#required-reviewers) lists.

The task, the maintainer, or the agent doing the work may raise any value above its floor, with a reason. Nobody
lowers a value below its floor. Rerun the classifier on every review round and paste its output in the round summary.

## Required reviewers

In the loop the lead starts exactly the roles in the classifier's `required` list, plus each profile `reviewers` entry
whose own `paths` or `when` matches, in the first review round; [Round](SKILL.md#round) step 3 sets which roles a later
round starts. The classifier's code and tests in [`scripts/risk/`](../../../scripts/risk/) decide that list; this
section describes what they decide, so a person can tell when each reviewer runs. The code reviewer and the scope
reviewer always run, and the others run on the final values, each a floor or a value raised above it. The comment and
formal-specs reviewers are not in the classifier's list: their profile entries add them. The comment reviewer runs for a
change to a `.ts` or `.tsx` file. The spec and translation reviewers run for a change to a spec, the coverage reviewer
also for a requirement or operations expectation, and the test reviewer and claim breaker for a change to a spec or to a
test, with the glossary, fixtures and code that the entries in [the profile](../../orchestration.yml) add.

| Reviewer     | Runs when                                                                                                                                                                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Security     | Data D2 or D3, regulatory not `none`, or a change to authentication, session, or tenant paths                                                                                                                                                                                         |
| Architecture | Blast radius B3, a change to the agent loop's guardrails, a new package, a new `package.json` dependency, or a new module exported from a package entry point                                                                                                                         |
| UX           | A change to UI paths under `packages/frontend/`                                                                                                                                                                                                                                       |
| Verifier     | Reversibility R3, blast radius B3, data D2 or D3, or regulatory not `none`                                                                                                                                                                                                            |
| Checker      | A change to the loop's guidance (`.agents/skills/orchestrate/`, its `.claude/skills/orchestrate` link, `.agents/agent-rules.md`, `.agents/roles/`, `.agents/orchestration.yml`, `.agents/verification-harness.md`, `.claude/agents/`); it runs the [scenario procedure](scenarios.md) |

Given the task file and the raised values, the classifier adjusts the list in three ways: a value raised above its
floor adds the roles that value requires; a task with `no-behavior: yes` runs no verifier, and the output lists the
verifier as removed with its reasons; and the task file's `added-reviewers`, which a [task source](SKILL.md#task-sources) may
set for its tasks, are added, never removing one. Every role in the output carries its reasons.

## Process by risk

A task run through the loop is one pull request, whatever its risk. Risk decides the reviewers, listed under
[Required reviewers](#required-reviewers), and the evidence. Work with behavior whose final values are R3, B3, D2 or D3, or a
regulatory attribute other than `none` is **verifier-required** work, and its claims get a verification report. Work
with no behavior, such as refactors, documentation, and dependency updates, uses normal CI and no verification report.
Tooling that adds or changes what a command or script does is behavior and carries a Procedure of commands, observed
through the Command channel in the [verification harness](../../verification-harness.md#evidence-channels); a checker
runs it and no verifier is needed. A refactor of tooling that changes no command's behavior has no behavior.
Requirements changes are not classified. They use their own workflow and land on `main` directly.

What each case needs, at the minimum:

| Risk                                 | Claims                                                                                                                                                                                                                                            | Verifier                                                                                                                                                                                                                                                                                                      |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loop task that requires the verifier | The task's approved [claims](task-file.md#claims): numbered claims, each with its observation and channel, one per irreversible change, and the manual procedure for a feature or for tooling that adds or changes what a command or script does. | One reply on the verified head, through the [verification harness](../../verification-harness.md), at the time [Round](SKILL.md#round) sets. Every claim must be `established` (or covered by an approved limitation: see below) and every approved telemetry row `present`, with no forbidden data observed. |
| Other behavior                       | The manual procedure for a feature, or for tooling that adds or changes what a command or script does.                                                                                                                                            | None. The check step, the other reviewers and a checker for the procedure.                                                                                                                                                                                                                                    |
| No behavior                          | None                                                                                                                                                                                                                                              | None. Normal CI and the checks the pull request names.                                                                                                                                                                                                                                                        |

For a task that carries [approved items](task-file.md#task-properties), the approved claims and the manual procedure
are the parts and sections assigned to that task. A `not established` or `blocked` result passes only with a
limitation already approved for that claim on that task; every other claim must be `established`.

Pull requests and issues opened before the matrix use tiers. Read **High** as verifier-required,
**Standard** as other behavior, and **Light** as no behavior.

## Recording and changing risk

- A spec or child issue's **Risk tier** section records each value, as the planning file's
  [`## Issues`](../../planning.md#issues) section sets, and as the pull request body does. An agent drafting the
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
  needs claims or plan-held items the [task file](task-file.md) does not hold (for example the verifier
  becomes required, or a new telemetry attribute), which the person confirms there before they are implemented;
  otherwise the lead passes the raised value to the classifier in the next round and records it.
- Anyone, including an agent, may raise a value by recording the reason in the issue, or in the pull request when
  there is no issue.
- No one lowers a value below its floor. Changing a floor means changing `risk-paths.json` in its own pull request. A
  regulatory attribute from a `Regulatory` or `Security` requirement cannot be set aside.
- Risk is recorded in the Risk section, not a label. No `risk:` label is applied.
