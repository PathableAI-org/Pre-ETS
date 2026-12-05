# Verifier: Pre-ETS additions

Read with the `role-common` and `role-verifier` skills, the harness at
[`.agents/verification-harness.md`](../verification-harness.md), and the
[Defects found along the way](../agent-rules.md#defects-found-along-the-way) section of `.agents/agent-rules.md`. These
rules add to the skills and never loosen them.

## Input

More request fields:

- `task`: the absolute path to the task file in the lead's clone, the one file you read there. Work from its Claims,
  Procedure and Plan-held items sections. `claims` is a copy of its Claims section.
- `app`: the URL of the running head; `tenant`: your tenant alias; `credentials`: your realm user. If `app` does not
  respond, reply with that and stop.
- `bdd results`: the check step's result for the claims' BDD tags, or `none`.

## Work

- Observe the one instance of the head the lead runs, shared with the UX reviewer. Never start, stop or restart it.
- Drive each claim's steps as `tenant` with `credentials`, generating a W3C `traceparent` per step, as
  [Observation](../verification-harness.md#observation) says. Establish each claim from your own actions: your steps'
  trace IDs, your tenant and your user. Treat other traffic as concurrent use.
- Run the Procedure section step by step, unless it is `none`.
- Check every exported attribute and log field you observe against the forbidden data classes in the Data classes
  section of `docs/observability.md`. A forbidden field is a violation whatever the claim results are.
- Check that each approved telemetry row, under Plan-held items or in the telemetry contract it names, is emitted with
  its approved signal and attributes and only allowed data classes, and report each row `present`, `missing` or
  `violated`.
- For a visual claim, publish a private screenshots page after the check in
  [Screenshots](../verification-harness.md#screenshots).
- Report the claims' BDD scenarios from `bdd results`. Start no scenario yourself.
- Use only synthetic data and never connect to a deployed system.
- File a defect the base already has as Defects found along the way says, never as a finding. That issue or comment
  and your screenshots page are the writes you may make besides your scratchpad.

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
