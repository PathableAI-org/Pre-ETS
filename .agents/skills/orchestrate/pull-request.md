# Pull request

Read this at [Round](SKILL.md#round) step 4 to fill the pull request body.

## Pull request body

Use the [change template](../../../.github/PULL_REQUEST_TEMPLATE/change.md) and its headings, and fill:

- **Decisions for the reviewer**, as [its section](#decisions-for-the-reviewer) sets.
- **Risk**, from the classifier's final output, as
  [Recording and changing risk](risk.md#recording-and-changing-risk) sets: a line
  per value with its floor and the reason for anything above it.
- **Scope** (**Authority** in a template without Scope): the task file, pasted whole in a collapsed block.
- **Acceptance criteria marked `(pull request body)`**: satisfy each one in the body, and say in Change which section
  satisfies it.
- **Evidence**, in the fixed format of the [Evidence section](#evidence-section).
- **Validation**: the checks run and their results.

Pull requests from the loop carry no `risk:` label and are created ready, with
`gh api repos/{owner}/{repo}/pulls -f title=… -f head=… -f base=main -F draft=false -F body=@<file>`. Post no reviewer findings or records on the pull request.

## Decisions for the reviewer

Every pull request body opens with a **Decisions for the reviewer** section, before the evidence. It names what a
person must actually decide to approve this pull request, so a long body or a stack approved together is not
approved without reading it:

- A first line naming the pull requests approved with this one, when a stack is approved or merged together.
- Then three to five bullets, each starting with one of these labels: **Tradeoff**, **Contract change**,
  **Accepted limitation**, **Beyond plan**, **Evidence substitution**, or **Outstanding manual check**. Each bullet
  says what was chosen or left undone and links where the full evidence is.
- Every `not established` or `blocked` result, accepted or approved limitation, library workaround, change beyond the
  task's text, substituted observation, and manual check still waiting for a person appears there. Group related
  items rather than dropping one.
- More than five bullets usually means the pull request carries more than one decision. Consider splitting it.
- When there is nothing to decide, write `None: conforms to the approved contract, with no limitations.` Do not use that line when the body below records a limitation.

The rest of the body is the evidence for those decisions. For example:

```markdown
## Decisions for the reviewer

- **Accepted limitation, L-1 (#400):** `Modal` cannot be made non-dismissible. The workaround leaves a visible
  Close modal button that does nothing. Re-run V-011 when #400 lands.
- **Evidence substitution:** the step 3 sequence is produced with a renewal from a second browser, because a
  broadcast renewal never conceals.
- **Outstanding manual check:** the screen-reader items need a person. V-019 to V-022 stay incomplete.
```

## Evidence section

Every pull request body has an **Evidence** section in this fixed format, so the
[guidance retrospective](../guidance-retrospective/SKILL.md) can read it:

````markdown
## Evidence

Risk: floors R2 B3 D1, required: code, scope, security, architecture, verifier
Specialists: `requirements-bdd-author` skill entry (path `tests/bdd/requirements/session.feature`), built by the implementer
Test gate: did not run: no test protects a spec claim
Checks: final `pnpm check:task` pass green on <short SHA>
Procedure: <verifier, UX reviewer or checker> <result>, or none
Reviews: code, scope, security, architecture, verifier; 2 rounds
Reviewer cost: code R1 41k, R2 12k; scope R1 9k, R2 4k; security R1 38k, R2 11k; architecture R1 30k, R2 8k; verifier R1 52k, R2 20k
Check passes: 3f2a1c9 2, 8b7d0e4 1
Carried forward: 8b7d0e4 from 3f2a1c9: pnpm test:tooling, pnpm --filter @pathableai/pre-ets-domain run test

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

Test changes: moved the session tests to `session.test.ts`, decided without asking
New dependencies: none
Step-ups: implementer, round 2, did too little (skipped a file the brief named), sonnet/low → sonnet/medium
Lead edits: one-line import fix in domain index (brief longer than diff)
Stops for the person: no-recommendation: which of two documented cache keys to keep → the tenant key, changed what shipped: no
Plan approval: would self-merge no (2: `.github/workflows/` changed); person changed: no

Decided without asking:

| Category  | Decision                                     | Reason                                 | To reverse                   |
| --------- | -------------------------------------------- | -------------------------------------- | ---------------------------- |
| test-move | Moved the session tests to `session.test.ts` | The module split; no assertion changed | Move them back in one commit |
| wording   | Kept "sign in" over "log in"                 | The glossary uses "sign in"            | Replace the two strings      |
````

- The first line gives the final classifier floors and `required` list; the `Classifier:` block holds the final
  `pnpm classify` JSON, collapsed.
- `Specialists:` names each profile `builders` and `reviewers` entry that applied, with the path or the `when` reason it
  matched and who built the part, or `none applied`.
- `Test gate:` names the entries that applied, the number of gate rounds, and each time the gate ran again after it was
  clear and why, or says `did not run:` and the reason. Its findings are rows of the table.
- The next lines give the final check pass, who ran the procedure and its result or `none`, and the
  reviewers run with the round count.
- `Plan approval:` is the shared skill's line; the section The Plan approval line in its `plan-approval.md` gives its
  forms. Every pull request carries it, because it is how the agreement between the lead and the person is counted.
- `Reviewer cost:` gives the tokens each reviewer, verifier or checker subagent's completion reported, by role and
  round (R1, R2, ...). A role run again in the same round is listed again under that round
  (`verifier R1 30k, R1 12k`). Review rounds on a Copilot fix count apart and use `C1`, `C2` (`code C1 9k`). It says
  `none` when no such subagent ran and `unknown` for a completion that reported no count. `Check passes:` gives, per
  commit on the branch, the short SHA and the number of `pnpm check:task` passes run on the tree before it was
  committed. It says `<short SHA> unknown` for a commit whose passes the lead did not see, such as one already on an
  arrival branch.
- `Carried forward:` has one entry per commit made after a fix round, as `<commit short SHA> from <full-pass short
  SHA>: <checks>`, the checks being those the fix round's report lists as carried forward, as the
  [Check step](build.md#full-pass-and-fix-round) sets. Entries are separated by `; `. It says `none` when every commit
  followed a full pass.
- The table has one row per finding. Severity is `blocking` or `advisory`. Closure is `fixed`, `justified`,
  `withdrawn`, `fixed, not re-reviewed`, or `filed #<n>`. Copilot's findings are rows too, with reviewer `copilot`.
- `Approved claims:` points to the [task file](task-file.md), which the body's Scope section carries whole (Authority
  in a template without Scope): its Claims, Procedure and Plan-held items sections are what the person approved.
- The `Claims` table, `Telemetry rows:`, `Verified SHA:` and `Forbidden data observed:` appear only when the verifier
  ran, after the findings table. Claims are V-numbered;
  [Process by risk](risk.md#process-by-risk) owns what they
  contain.
- `Step-ups:` has one entry per step-up: role, round, cause, and from → to; `none` when there were none.
- `Test changes:` names each deleted, skipped, loosened, moved or stricter check, each change to protected evidence and
  each accepted gap added or widened in [`tests/claims.md`](../../../tests/claims.md), with the person's answer or
  `decided without asking`, or `none`. `New dependencies:` names each package added, why, and the person's answer or
  `decided without asking`, or `none`.
- `Lead edits:` names each small lead edit, or `none`. `Stops for the person:` logs each stop as `category: question →
  answer, changed what shipped: yes or no`, with the shared skill's Question log categories and those [Stops that stay](SKILL.md#stops-that-stay) gives, or
  `none`. A standing decision applied without asking counts as a stop, logged in the same form with
  `standing decision <record URL>` before the question.
- The `Decided without asking` table has one row per choice you decided, as
  [Decided without asking](SKILL.md#decided-without-asking) says: category, decision, reason and how to reverse it.
  With none, write `Decided without asking: none` in place of the table. It does not replace **Decisions for the
  reviewer**: an item that is both appears in both.
