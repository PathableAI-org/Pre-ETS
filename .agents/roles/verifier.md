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
- `check report`: the head SHA, then the lead's `pnpm check:task` report for that tree, or `none`. In Pre-ETS the lead
  runs the check step through that command, which chooses and runs the checks mechanically, so its report stands where
  the `role-verifier` skill reads the checker's reply: test it in that report's format, and treat a report whose first
  SHA is not your `head` as `none`.

## Work

- Cite the `check report` for each claim a check it lists as passed already shows, as the `role-verifier` skill's
  step 3 sets: a check that observes through the claim's channel and would fail for a meaningful violation. Give that
  check, its result and the commit it ran on as the claim's evidence, and do not run it again. A failed or `not run`
  check shows nothing.
- Observe the running head for every claim the check report does not settle, exactly as below.
- Follow the harness's [Observation](../verification-harness.md#observation) as `tenant` with `credentials`.
- Run the Procedure section step by step, unless it is `none`.
- Check every exported attribute and log field you observe against the forbidden data classes in the Data classes
  section of `docs/observability.md`.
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
