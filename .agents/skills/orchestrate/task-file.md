# Task file

The loop's one input. [Intake](intake.md) writes it; a workflow that embeds the loop may write it itself. It lives
beside the unpushed commits and survives what they survive.

Path: `.orchestrate/<branch with "/" as "-">.md` in your clone (gitignored). Pass its absolute path.

```markdown
---
source: <issue URL | task-source reference | prose>
branch: <the branch the loop works on>
confirmed: <person YYYY-MM-DD | person YYYY-MM-DD by delegation (how) | source>, with any standing decisions applied since
requirements: <requirement IDs with AC numbers | none>
expected-paths: <comma-separated globs | none>
arrival-branch: no
person-authored: no
no-behavior: no
approved-items: person
added-reviewers: none
build-step: none
evidence-only-commit: no
---

## Outcome

## In scope

## Exclusions

## Acceptance criteria

## User flows

## Claims

## Procedure

## Plan-held items
```

- **Front matter.** The last seven keys are the [task properties](#task-properties), shown at their defaults.
- **`expected-paths`.** The paths the task is expected to touch, as comma-separated globs, or `none`. Intake fills it
  and runs `pnpm classify --paths` on it, as [Floors and the classifier](risk.md#floors-and-the-classifier)
  describes, to predict the roles before anything is built. It is a prediction for risk only, not scope: no reviewer
  judges the diff against it. A file without the key, such as one a task source writes, reads as `none`.
- **`confirmed`.** `source` only when every section is copied word for word from text a person wrote or approved (an
  issue body, merged artifacts), apart from the Claims, Procedure, Plan-held items, User flows and
  `(pull request body)` markers drafted from a spec or child issue's acceptance criteria as [Intake](intake.md) step 3
  says. Otherwise the person who confirmed the whole file and the date. When a person
  confirms through a [caller](fresh-context.md#callers) (a file it hands over, or one intake wrote and it relayed),
  write the person, the date and `by delegation` with, in parentheses, how the person approved and who wrote the file;
  a second colon would break the front matter. That counts as the person's confirmation; the person confirms a later
  change through the caller. When a [standing decision](SKILL.md#standing-decisions) confirms a change, keep the value and
  append `, standing decision YYYY-MM-DD (epic <n>)` with the record's date, and no `#`, which would start a YAML comment. An empty value means the loop must not start.
- **Sections.** Keep all eight headings, in this order; write `none` under one that does not apply. **User flows**:
  the flows a user walks, from the acceptance criteria, when the task has UI. **Claims**: numbered `V-001`…, each with
  its observation and evidence channel, plus approved limitations. **Procedure**: steps, which may be commands, with expected observations.
  **Plan-held items**: telemetry rows and new public signatures, written out or named by the
  document that holds them. [Claims](#claims) says when each is needed. An acceptance criterion that only the pull
  request body can satisfy, since that body does not exist at local review, starts with `(pull request body)`; the
  [scope reviewer](../../roles/scope-reviewer.md) skips it.
- **Person-confirmed or issue-sourced content only.** Reviewers read this file, so it never holds the lead's approach, file lists
  (apart from `expected-paths`), design notes or reasoning; those go in the [digest](build.md#digest). The security reviewer does not read its
  claims, procedure or plan-held items.
- **Changes.** After confirmation, change the file only with the person's confirmation, which a
  [standing decision](SKILL.md#standing-decisions) that covers the change gives, and update `confirmed`.

## Task properties

A [task source](SKILL.md#task-sources) may set these keys; its section gives the
values.

- **`arrival-branch`**, default `no`. `yes`: work on the branch you are handed, which may hold
  commits, and create none.
- **`person-authored`**, default `no`. `yes`: the branch content is the person's. Do
  not write or regenerate it and run no implementer build: you run the check step, and the implementer fixes only
  mechanical check failures (formatting, links). Findings on the content go to the person, who revises the branch;
  review the new commits in the next round.
- **`no-behavior`**, default `no`. `yes`: the task adds or changes no behavior, as
  [Process by risk](risk.md#process-by-risk) describes. The classifier reads it, and
  the task needs none of the items under [Claims](#claims). Tooling that adds or changes what a command or script does
  is behavior, so it is not `yes`; a refactor of tooling that changes no command's behavior stays `yes`.
- **`approved-items`**, default `person`. `source`: the task carries its claims, manual
  procedure and plan-held items as already approved; they may be parts of claims, some sections of a procedure, with
  approved limitations on named claims. [Claims](#claims) sets what the file then holds.
- **`added-reviewers`**, default `none`. `<reviewer names>`: the reviewers
  the source adds; the classifier reads them, as
  [Required reviewers](risk.md#required-reviewers) describes.
- **`build-step`**, default `none`. `<command or skill>`: brief the implementer to run
  it as its `build`, do yourself the steps its owner keeps for you, and let the loop run no command its owner says it must not run.
- **`evidence-only-commit`**, default `no`: any commit after the verified head is a round. `<file>`: add one commit after the verified head that records execution results in that file and nothing else; it
  needs no new verification or review round, and the Evidence section's `Verified SHA:` names the verified head.

## Claims

A task with behavior needs these in its file, confirmed with it before implementation:

- for a feature, or for tooling that adds or changes what a command or script does, its agent-executable manual
  procedure; for tooling its steps are commands, observed
  through the [Command channel](../../verification-harness.md#evidence-channels);
- when the verifier is required, numbered claims, each with its observation and evidence channel, plus one per
  irreversible change, such as a migration run against seeded data and checked;
- its plan-held items: any telemetry contract rows (signal, attributes, allowed data classes) and new public signature the task needs.

A task with none of these, such as a docs change or a refactor of tooling, has nothing to approve. With `approved-items: source`
the file holds only what is assigned to the task: its claims or claim parts (not whole claim IDs when only a
part is assigned), the limitations approved for them, the assigned sections of the manual procedure (not a whole
feature procedure), and its telemetry rows and public signatures, copied or named by the document that holds them.
An item its source lacks is a [correction](SKILL.md#corrections),
not a new approval.
