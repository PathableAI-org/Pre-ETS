# Task file

The loop's one input, as [Task file](../../../docs/engineering/orchestration.md#task-file) sets. [Intake](intake.md)
writes it; a workflow that embeds the loop may write it itself and skip intake.

Path: `.orchestrate/<branch with "/" as "-">.md` in the lead's clone (gitignored). Pass its absolute path.

```markdown
---
source: <issue URL | task-source reference such as `spec-kit 012-idle-timeout slice 2` | prose>
branch: <the branch the loop works on>
confirmed: <person YYYY-MM-DD | person YYYY-MM-DD by delegation (how) | source>
requirements: <requirement IDs with AC numbers | none>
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

- **Front matter.** The last seven keys are the
  [task properties](../../../docs/engineering/orchestration.md#task-properties), shown at their defaults. Set values:
  `arrival-branch: yes`, `person-authored: yes`, `no-behavior: yes`, `approved-items: source`,
  `added-reviewers: <reviewer names>`, `build-step: <command or skill>`,
  `evidence-only-commit: <the file that takes the results>`.
- **`confirmed`.** `source` only when every section is copied word for word from text a person wrote or approved (an
  issue body, merged artifacts). Otherwise the person who confirmed the whole file and the date. When a person confirms the file
  through a [caller](../../../docs/engineering/orchestration.md#callers) (a file the caller hands over, or one intake wrote and
  the caller relayed), write the person, the date and `by delegation` with, in parentheses, how the person approved and
  who wrote the file; a second colon would break the front matter. That counts as the person's confirmation; the
  person confirms a later change through the caller. An empty value means the loop must not start.
- **Sections.** Keep all eight headings, in this order; write `none` under one that does not apply. **User flows**:
  the flows a user walks, from the acceptance criteria, when the task has UI. **Claims**: numbered `V-001`…, each with
  its observation and evidence channel, plus approved limitations. **Procedure**: steps with expected observations.
  **Plan-held items**: telemetry rows, client-component reasons and new public signatures, written out or named by the
  document that holds them. [Claims](../../../docs/engineering/orchestration.md#claims) says when each is needed.
- **Person-confirmed content only.** Reviewers read this file, so it never holds the lead's approach, file lists,
  design notes or reasoning; those go in the [digest](build.md#digest).
- **Changes.** After confirmation the lead changes the file only with the person's confirmation of the change, and
  updates `confirmed`.
