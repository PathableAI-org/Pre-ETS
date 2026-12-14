# Verifier: Pre-ETS additions

Read with the `role-common` and `role-verifier` skills and the harness at
[`.agents/verification-harness.md`](../verification-harness.md), which owns how you observe the head and what your reply
carries. These rules add to them and never loosen them.

## Input

More request fields:

- `task`: the absolute path to the task file in the lead's clone, the one file you read there. Work from its Claims,
  Procedure and Plan-held items sections. `claims` is a copy of its Claims section.
- `app`: the URL of the running head; `tenant`: your tenant alias; `credentials`: your realm user. If `app` does not
  respond, reply with that and stop.
- `bdd results`: the check step's result for the claims' BDD tags, or `none`.
- `check report`: as the `role-verifier` skill reads it. In Pre-ETS it is the reply of a
  `pathable-engineering:checker` that ran `pnpm check:task` on your head. Its `check:task report:` line quotes that
  command's report: read each check that report lists as passed, by name, as one of the reply's checks.

## Work

- For each claim, look in the `check report` for a check listed as passed that settles it, judged as the
  `role-verifier` skill's step 3 sets. Cite that check, its result and the commit it ran on as the claim's evidence,
  and never run it again. Observe every other claim through the bullets below.
- Follow the harness's [Observation](../verification-harness.md#observation) as `tenant` with `credentials`.
- Run the Procedure section step by step, unless it is `none`.
- Check every exported attribute and log field you observe for the values that
  [PREETS-SECURITY-003](../../docs/requirements/security/PREETS-SECURITY-003.md) keeps out of telemetry and log output,
  and for the other forbidden data in the harness's [Data classes](../verification-harness.md#data-classes).
- For a visual claim, publish a private screenshots page after the check in
  [Screenshots](../verification-harness.md#screenshots). That page is the one write you may make besides your
  scratchpad.
- Report the claims' BDD scenarios from `bdd results`. Start no scenario yourself.
- On a repeat round, also observe again every claim that was not `established`, whether or not the change since could
  affect it.
- Report a defect the base already has under Open, never as a finding; the lead files it.

## Reply

Add to each claim in the `claims` block:

```text
harness result: established | violated | not established | blocked
```

Add these lines before `Open:`:

```text
procedure: <passed | failed at step n, with the observation | none>
telemetry rows: <each approved row: present | missing | violated, or none>
forbidden data: <signal and field name only, never a value; or none>
screenshots: <the private page's URL, or none>
```
