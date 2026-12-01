# Verification harness

This guide describes how a task's claims decide what runtime telemetry the product emits. It also describes how the
`verifier` subagent, defined in [`.claude/agents/verifier.md`](../../.claude/agents/verifier.md), uses that telemetry
to check the local head before the pull request opens. [Orchestration](orchestration.md) owns when the verifier runs and
the round. [Git and pull request workflow](git-workflow.md) owns risk and branches. [Testing as evidence](testing/README.md)
owns how evidence is chosen and judged. [Observability](../observability.md) owns the telemetry runtime and conventions.
The rules for stacks opened before the subagent loop are in the
[legacy copy](../../.agents/skills/orchestrate-stack/references/legacy-verification-harness.md).

A harness here means the instrumentation, fixtures, and procedures that let an agent see what the running
application did. Telemetry is designed in for verification rather than added afterwards.

## Telemetry follows verification

Each phase adds one layer. A loop task has no phases: its telemetry contract rows come from the plan, or from the task's
approved [claims](#claims), as the [constitution](../../.specify/memory/constitution.md) sets.

| Phase            | Artifact                 | Adds                                                                                                       |
| ---------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Specification    | `verification.md`        | For each claim, the observation that distinguishes it from its violation, and the evidence channel         |
| Engineering plan | `contracts/telemetry.md` | For each telemetry-channel observation, the span, log, or metric, its attributes, and the verifier's query |
| Engineering plan | `plan.md` slices         | Which slice implements which contracts, instrumentation, and claims                                        |
| Implementation   | Code and `quickstart.md` | The instrumentation itself, and summarized verification results                                            |

The specification names facts, not spans. "The authoritative deadline before and after Continue" is an observation.
"`SessionService.refreshForTenant` sets `preets.session.deadline_ms`" is a telemetry contract row.

Evidence channels are:

- **Server telemetry**: traces, logs, or metrics exported by the server process.
- **Browser telemetry**: traces exported by the browser when `BROWSER_TRACING_ENABLED=true` (see
  [Browser tracing switch](../observability.md#browser-tracing-switch)). Protected documents continue the server trace,
  same-origin requests carry the browser's `traceparent`, and the session coordinator records UI transitions, cross-tab
  sends and receipts, focus moves, form submits, and router transitions as closed-set spans
  ([Browser harness facts](../observability.md#browser-harness-facts)). Public documents run no browser tracing.
- **Browser interaction**: what Playwright observes in the page, such as roles, names, focus, and navigation.
- **Assistive technology**: a manual check with a screen reader or other assistive technology.
- **Module test**: public-interface examples, properties, or integration tests.
- **Requirements BDD**: tagged scenarios under `tests/bdd/`.

Pick the channel that can actually observe the fact. Telemetry does not replace browser interaction for what a
person perceives, and it does not replace module tests for durable regressions.

### What goes in telemetry

When a claim's approved evidence channel is server or browser telemetry, the telemetry contract
puts the runtime fact it needs in a span, log, or metric. Facts observed through browser interaction, assistive
technology, module tests, or requirements BDD need no committed telemetry. Typical facts are an operation's outcome,
the decision a policy made, a deadline or policy value, which tenant alias was bound, and the causal order of
operations in one journey.

A fact that falls in a forbidden data class in [Observability](../observability.md#verification-telemetry-conventions)
is never emitted. The telemetry contract says how that fact is verified instead.

Instrumentation named in an approved telemetry contract is product code. Commit it with the slice that implements
the behavior. Durable tests still do not assert spans, logs, or attributes. The verifier observes them.

## Verification by risk

The [risk matrix](git-workflow.md#risk) scales what verification needs, and
[Required reviewers](git-workflow.md#required-reviewers) says when the verifier runs. The row sets the minimum.

| Risk                                                          | Claims and `verification.md`                                                                                                                                                                                 | Verifier                                                                                                                                                                                                                           |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loop task that requires the verifier                          | The task's [approved claims](#claims): numbered claims, each with its observation and channel, one per irreversible change, and the manual procedure for a feature.                                          | One reply on the local head before the pull request opens, through [the verification loop](#the-verification-loop). Every claim must be `established` and every approved telemetry row `present`, with no forbidden data observed. |
| Stack opened before the loop: verifier required, new behavior | Everything in the telemetry table above, with every channel available. Each security, tenant, or PHI claim also names its rejection path.                                                                    | One report per slice, as the legacy copy describes.                                                                                                                                                                                |
| Stack opened before the loop: verifier required, fix          | None. The pull request body's Evidence section numbers the claims the fix establishes.                                                                                                                       | One report on the pull request for those claims, as the legacy copy describes.                                                                                                                                                     |
| Stack opened before the loop: other behavior                  | Claims limited to browser interaction, assistive technology, module tests, and requirements BDD, plus the planned manual procedure. A claim that needs a telemetry channel makes the work verifier-required. | One report per slice, using the browser, BDD, and module evidence, with no telemetry queries or forbidden-data check.                                                                                                              |
| No behavior                                                   | None                                                                                                                                                                                                         | None. Normal CI and the checks the pull request names.                                                                                                                                                                             |

Loop tasks that do not require the verifier use the checker and the other reviewers only, and need no claims beyond the
manual procedure for a feature.

## Claims

A claim is a statement about the running application that one observation can establish or violate. Claims are numbered
`V-001`, `V-002`, and so on. Each has:

- the **observation** that distinguishes the claim from its violation
- the **evidence channel** from [Telemetry follows verification](#telemetry-follows-verification)

Every irreversible change gets one more claim, for example a migration run against seeded data and checked, or an
exporter observed sending only allowed attributes. A feature also has a manual procedure: the steps and expected
observations an agent can execute, as [Principle V](../../.specify/memory/constitution.md) requires. An ID keeps its
claim once a reply uses it; a new claim takes the next number.

The lead drafts the claims from the task's acceptance criteria, and the person approves them once, before
implementation. The approved claims are recorded in the claims file and in the pull request body's `Approved claims:`
part. [Orchestration's Claims](orchestration.md#claims) owns how the lead drafts, approves and passes them.

## The verification loop

### Environment

The lead owns the environment. It starts one instance of the committed head from a detached worktree, in the
background, and the verifier and the UX reviewer observe that one instance in parallel
([Running the head](orchestration.md#running-the-head)).

- The instance runs in a detached worktree at the head SHA, so it is read-only with respect to the lead's branch.
- It runs on the shared local observability stack from [Observability](../observability.md#local-grafana--otlp), with
  OTEL enabled and `TELEMETRY_EXPORT_TIMING=immediate`, the verification mode of
  [Operating modes](../observability.md#operating-modes), which a production build must set. `LOG_LEVEL=Debug` is set
  as well, so each request emits the debug log records the telemetry contracts read
  ([Verification](../observability.md#verification)). The OTLP endpoint and service-name settings follow
  [Observability](../observability.md).
- `OTEL_SERVICE_VERSION` is the head SHA, and `service.version=<SHA>,service.instance.id=<instance UUID>` is appended
  to `OTEL_RESOURCE_ATTRIBUTES`, keeping any existing entries. The global Node SDK that exports HTTP, Redis, and
  runtime signals reads only `OTEL_RESOURCE_ATTRIBUTES`, so both settings are needed for every signal to carry the
  revision and instance.
- One UUID serves the instance's lifetime. It is the `service.instance.id` and the Redis key prefix
  `preets:verify:<uuid>:`; the lead deletes the owned keys when it stops the instance. Observers do not filter by
  `service.instance.id`; [Observation](#observation) owns how each attributes its evidence.
- The instance runs in host mode, so each observer gets its own tenant: `TENANT_RESOLUTION=host`, `BASE_HOSTNAME`, one
  `{alias}.json` tenant file in `TENANT_CONFIG_DIR` per observer and for the procedure checker, and one callback origin
  per tenant host in
  `OIDC_CALLBACK_ORIGINS_JSON`, as [multi-tenancy](../multi-tenancy.md#tenant-selection) and
  [authentication](../authentication.md#callback-and-local-provider-settings) describe. The head instance listens on port 3000, and each observer's `app` URL is its tenant's host URL with the realm's
  synthetic user from [local services](../docker-compose.md):
  - verifier: `http://springfield.localhost:3000` as `verifier`
  - UX reviewer: `http://shelbyville.localhost:3000` as `ux-reviewer`
- Data is synthetic, from the repository's fixtures. No real client records or credentials.

The procedure checker, which runs only when the verifier is not required, uses `http://springfield.localhost:3000` as
`verifier`.

For `walk base`, the lead runs a second instance of the base. It starts it from its own detached worktree at the base
SHA, on port 3002 with its own UUID, Redis prefix and worktree, and stops it and deletes its keys after the UX review. Its
`OIDC_CALLBACK_ORIGINS_JSON` maps `shelbyville` to `http://shelbyville.localhost:3002`. The UX reviewer walks it at
`http://shelbyville.localhost:3002` as `ux-reviewer`, in a fresh browser context (`browser.newContext()`), never the
head's, because cookies are not isolated by port. The verifier never uses it.

The lead stops the head instance and deletes its keys once the round's observers and any procedure checker reply. Ports 3000 and 3002 must be
free, so only one lead per machine runs observers at a time.

### Observation

The verifier drives each claim's steps against the instance. For a browser journey without browser tracing, Playwright
adds a W3C `traceparent` header that the verifier generates for each step. Server spans continue that trace, so each
step maps to a known trace ID. The verifier establishes a claim from its own step traces, its own tenant and its own
user, and treats other traffic on the instance as concurrent use. A retry needs no restart, and no new UUID.

It then queries the telemetry with the queries in `contracts/telemetry.md`, or in the approved claims for a loop task.
It uses the read-only Grafana MCP server configured in `.mcp.json`. It reads a record by its trace ID when the step
gives one; a trace search lists a new trace only after the trace store's search delay, as
[Observability](../observability.md#verification) describes. An empty result is inconclusive until the verifier
confirms that OTEL was enabled, traffic occurred, and the records had time to reach the collector.

With browser tracing, the instance sets `BROWSER_TRACING_ENABLED=true`, and the page exports under the instance's
`service.instance.id`. The verifier turns the harness's own `traceparent` injection off for the steps that sample
browser context. It waits for `<html data-preets-browser-tracing="started">` before a sampled step. Under immediate
timing the page exports each span as it ends, so no batch wait is needed. A fetch span ends about 300 ms after its
response, so it keeps the page open about a second after the last step before closing it.

The verifier checks that each approved telemetry row is emitted with its approved signal and attributes and only allowed
data classes, and reports each row `present`, `missing` or `violated`. It also checks that no exported attribute or log
field falls in a forbidden data class. That finding is a violation, whatever the claim results are.

### Reply

The verifier replies to the lead with one result per claim:

| Result            | Meaning                                                                                 |
| ----------------- | --------------------------------------------------------------------------------------- |
| `established`     | The required observation was made at the verified revision                              |
| `violated`        | A meaningful violation was observed                                                     |
| `not established` | The procedure ran but did not produce a conclusive observation                          |
| `blocked`         | A prerequisite outside the change prevented the procedure, such as a missing dependency |

The reply gives, for each claim, its result with its evidence (trace IDs or the query, or the procedure for a
non-telemetry channel) and its limits. It also gives the result of the manual procedure, each approved telemetry row as `present`, `missing` or `violated` (a `missing` or `violated` row is a blocking
finding, and the lead copies each status into the Evidence section's `Telemetry rows:` line), any forbidden data observed
(by signal and field name only, never a value), and the verified SHA. The verifier never prints credentials, cookies,
session references, tokens, or header values, even when they appear in telemetry; it reports that they appeared. The
lead copies the reply into the pull request body's
[Evidence section](orchestration.md#evidence-section) Claims table. The reply is information for the lead and the
reviewers, not proof by itself. Raw query output and transcripts are not committed.

### Screenshots

For a visual claim, the verifier publishes a private screenshots page and names it in the reply. Screenshots are never
committed. Before publishing, check every image for forbidden data as
[Visual review](git-workflow.md#visual-review) ("Check for forbidden data") says, and recapture rather than redact.

## Requirements BDD runs

The full requirements suite spends over half an hour waiting in real time for session deadlines. The loop therefore runs
only the scenarios that bear on the task, and the full suite runs nightly on `main`:

| Run                | Owner   | When                                                          | How                                                                                                                               |
| ------------------ | ------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Affected scenarios | Checker | Step 1's checks, each run                                     | `pnpm test:bdd:tags <tags>`, selected as [BDD commands](../../features/README.md#run-the-scenarios-a-change-touches) describes    |
| Claim scenarios    | Checker | Step 1's checks, for claims whose channel is requirements BDD | `pnpm test:bdd:tags <tags>` for the claims' tags, on the local head; the verifier reports the result from its `bdd results` field |
| Full suite         | CI      | Nightly on `main`                                             | The `Nightly BDD` workflow (`ci-bdd.yml`) on its schedule                                                                         |

When a check request includes BDD tags, the lead brings up the services (`pre-ets-setup services`) before that checker
runs, and the tags run after `pnpm build`.

- No agent runs the full suite, locally or by dispatching the workflow. A person may dispatch it on a branch, for
  example to show a harness fix before it merges.
- The nightly run catches regressions after merge. A nightly failure is a person's to triage, not a running agent's.
- A scenario outside the change's scope that fails in an agent's own run goes in the pull request body and to the lead.
  Do not patch unrelated scenarios in the pull request.

## Known limits

- Claims that need a real tenant login stay `blocked` until a feature provides one, as in #155.
- Browser telemetry records only the closed-set facts in [Browser harness facts](../observability.md#browser-harness-facts).
  Plan anything else a person perceives, such as text, names, and what is visible, through browser interaction.
- Browser telemetry cannot record its own absence. Show that a page sends no context or loads no tracing code through
  browser interaction.
- A request sent before the readiness marker carries no browser context, and a fact recorded before it is replayed as
  a root span. Two form submits, or two router transitions, within 5 seconds leave both requests unparented. Sample
  one interaction of each kind at a time.
- Only documents under the protected `(app)` layout run browser tracing.
- Assistive-technology observations remain a person's manual check. The verifier can report what the accessibility
  tree exposes, which does not establish what a screen reader announces.

## Open stacks

A stack opened before the subagent loop keeps the verification session, with its requests, reports in git notes, gate
and ready hook. Its rules are in the
[legacy copy](../../.agents/skills/orchestrate-stack/references/legacy-verification-harness.md) and the
`verification-harness` skill. This guidance retires with `orchestrate-stack`.
