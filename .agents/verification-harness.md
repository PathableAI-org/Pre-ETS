# Verification harness

The rules the lead, the verifier, the UX reviewer and a procedure checker follow to observe a task's head, and the
telemetry conventions and data classes that every telemetry contract, the instrumentation that implements it and the
reviewers who judge it follow. The profile
names this file as `docs.verification-harness` and `docs.evidence-channels`. It holds every rule the observers need;
where it links a spec, a requirement or a setup file, read that section when the step that needs it comes up.

## Evidence channels

A claim names one of these channels:

- **Server telemetry**: traces, logs, or metrics exported by the server process.
- **Browser telemetry**: traces exported by the browser when `BROWSER_TRACING_ENABLED=true` (the switch's values are in
  the comments of [`packages/frontend/.env.example`](../packages/frontend/.env.example)). Protected documents continue the server trace,
  same-origin requests carry the browser's `traceparent`, and the session coordinator records UI transitions, cross-tab
  sends and receipts, focus moves, form submits, and router transitions as closed-set spans (the closed sets are the
  types in [`browser-tracing.ts`](../packages/frontend/src/shared/browser-tracing.ts), and the records the page may export
  are the allow list in [`export-filter.ts`](../packages/frontend/src/shared/browser-tracing/export-filter.ts)). Public documents run no browser tracing.
- **Browser interaction**: what Playwright observes in the page, such as roles, names, focus, and navigation.
- **Assistive technology**: a manual check with a screen reader or other assistive technology.
- **Module test**: public-interface examples, properties, or integration tests.
- **Requirements BDD**: tagged scenarios under `tests/bdd/`.
- **Command**: a command run at the committed head from the repository root, observed by its exit status and its
  output. It needs no services, app, tenant or credentials, so it is the channel for what tooling does.

## Claims

A claim names facts, not spans. "The authoritative deadline before and after Continue" is an observation.
"`SessionService.refreshForTenant` sets `preets.session.deadline_ms`" is a telemetry contract row.

Claims are numbered `V-001`, `V-002`, and so on. An ID keeps its claim once a reply uses it; a new claim takes the next
number.

## Telemetry conventions

Every telemetry contract row, and the instrumentation that implements it, follows these:

- **Spans** carry facts about one operation and its causal place in a request or journey. Prefer annotating the
  existing `Effect.fn` span, named `Service.operation`, over adding a new span.
- **Logs** record a discrete decision that a verifier searches for by message, such as a rejected configuration. Use a
  fixed message per decision and put the varying facts in structured annotations.
- **Metrics** record rates and distributions across many requests, such as renewal outcomes per minute. Metric
  attributes stay low-cardinality: no session, trace, user, or request identifiers, and no timestamps.
- Custom attributes use `preets.<area>.<name>` in snake case, for example `preets.session.deadline_ms`. Standard
  OpenTelemetry semantic-convention keys keep their own names.
- Every span named in a telemetry contract sets `preets.outcome` to a value from a closed set that the contract defines,
  such as `renewed` or `rejected_late`.
- Times are epoch milliseconds with a `_ms` suffix. Durations are milliseconds with a `_duration_ms` suffix.
- Correlation uses W3C trace context, `service.version` set to the revision under verification, `service.instance.id`
  set to the verification run's UUID, `session.id` set to the session's opaque telemetry ID (never its cookie
  reference), and `preets.tenant.alias`.

### Data classes

| Allowed                                         | Forbidden                                                                       |
| ----------------------------------------------- | ------------------------------------------------------------------------------- |
| Outcomes and decisions from closed sets         | Credentials, API keys, and header values such as Authorization or Cookie        |
| Non-secret policy and configuration values      | Session references and other cookie values                                      |
| Deadlines, timestamps, durations, and counts    | Access, ID, and refresh tokens                                                  |
| Opaque identifiers generated only for telemetry | OIDC authorization codes, state, nonce, and PKCE verifiers                      |
| Tenant alias and route templates                | Personal data, including names, email addresses, and identity-provider subjects |
| Revision and environment names                  | PHI, client record content, and free text from users or the page                |

When a verifier needs a forbidden fact, the telemetry contract records how the fact is verified instead, for example
through a module test or an opaque correlation identifier. A forbidden value found in exported telemetry is a
verification failure for the slice that emitted it.

### Existing verification signals

Signals already emitted by the session, coordination, and protection flows are listed below. Reference those rows
from a feature's telemetry contract instead of redefining them.

These spans and logs let a verifier observe session, coordination, and protection outcomes from exported telemetry.
They follow the [telemetry conventions](#telemetry-conventions). Every row is on an existing `Effect.fn` span. Each
span sets `preets.outcome` from the closed set listed. Durable tests do not assert any of them.

Correlate through W3C trace context, `service.version`, `service.instance.id`, `preets.tenant.alias`, and
`session.id`. `session.id` is the record's opaque telemetry UUID, present wherever a stored record was decoded or
created. No signal carries the session reference, cookie, coordination tag, issuer, subject, or any token.

#### Session service spans

| Span                              | `preets.outcome`                                                                               | Other attributes                                                                                                                                |
| --------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `SessionService.establish`        | `established`, `unavailable`                                                                   | `preets.session.deadline_ms`, `preets.session.idle_timeout_minutes`, `preets.session.warning_lead_minutes`, `preets.tenant.alias`, `session.id` |
| `SessionService.read`             | `current`, `expired`, `missing`, `no_reference`, `unavailable`                                 | `preets.session.deadline_ms`, `preets.session.revision`, `preets.session.warning_lead_minutes`, `session.id` when a record was decoded          |
| `SessionService.readForTenant`    | `current`, `no_session`, `tenant_mismatch`, `unavailable`                                      | `preets.tenant.alias`. The child `SessionService.read` span carries the record facts                                                            |
| `SessionService.refreshForTenant` | `renewed`, `unchanged`, `expired`, `missing`, `no_reference`, `tenant_mismatch`, `unavailable` | `preets.session.activity`, `preets.session.activity_class`, `preets.tenant.alias`, policy minutes, and the record facts listed for `read`       |
| `SessionService.invalidate`       | `removed`, `missing`, `rejected_late`, `no_reference`, `unavailable`                           | `preets.session.logout_cutoff_ms` when the caller supplied a cutoff                                                                             |

- `renewed` means a qualifying activity wrote a new deadline. `unchanged` means a caller passed an excluded activity
  to `refreshForTenant` and the record was left as stored. No HTTP path does that today. Excluded requests at the
  gate, and `GET /session/status`, read through `readForTenant` instead. Over HTTP, an excluded request shows as
  `protectRequest` with `preets.protection.renewal = none`, and its child `SessionService.read` shows `current` with
  the same `preets.session.deadline_ms` and `preets.session.revision` as before the request. `no_reference` means the request carried no well-formed reference, so no store call
  was made.
- `preets.session.activity` is the activity literal, for example `deliberate-page-request` or `keyboard-interaction`.
  `continue-session` is the expiration warning's Continue, which reaches this span through `sessionActivity`; it
  never answers `unchanged`. `preets.session.activity_class` is `qualifying` or `excluded`.
- On a qualifying refresh, `preets.session.idle_timeout_minutes` and `preets.session.warning_lead_minutes` are the
  effective tenant policy the renewal adopts. On a renewed record, `preets.session.deadline_ms` is the new
  authoritative deadline and `preets.session.revision` is the stored revision after the write.
- `rejected_late` on `invalidate` is a cutoff logout that reached the store after `notAfter` and deleted nothing.

#### Host adapter spans

| Span                                         | `preets.outcome`                                                                                                                                                         | Other attributes                                                                                                                                                                                                   |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `protectRequest`                             | `admitted`, `redirected_login`, `denied_unauthenticated`, `denied_forbidden`, `unavailable`, `tenant_failure`                                                            | `preets.protection.entry` (`document`, `application`), `preets.protection.renewal` (`deliberate-page-request`, `none`), `preets.protection.server_action`, `preets.protection.denial_cause`, `preets.tenant.alias` |
| `sessionActivity`, `sessionStatus`, `logout` | `ok`, `unauthenticated`, `tag_mismatch`, `cross_origin`, `unsupported_content_type`, `invalid_body`, `rejected_late`, `tenant_mismatch`, `unavailable`, `tenant_failure` | `preets.tenant.alias` once the tenant resolved                                                                                                                                                                     |
| `authorizeSessionAction`                     | `authorized`, `session_changed`, `no_session`, `tenant_mismatch`, `unavailable`, `tenant_failure`                                                                        | `preets.tenant.alias`                                                                                                                                                                                              |

`preets.protection.server_action` is set on every gated request: `fetch` when the request carries `next-action`,
`document` for a Server Action candidate sent as a navigation without it (a no-script submission), and `none`
otherwise. `preets.protection.denial_cause` is set only with `denied_unauthenticated` on a Server Action candidate:
`expired` when the child `SessionService.read` returned the record past its deadline, and `unknown` otherwise. A gate
denial has no `authorizeSessionAction` span in its trace, because the action never runs.

The session-service span under each adapter span carries the session facts for that request. `rejected_late`
appears only on `logout`. A request the gate denies never reaches its handler. For example, activity after expiry or
logout shows only on the `protectRequest` span and its session-service child.

#### Authentication completion signals

`AuthenticationService.complete` sets `preets.outcome` to `confirmed`, `not_fresh_missing`, `not_fresh_stale`,
`denied`, `unavailable`, or `tenant_failure`. It also carries:

- `preets.tenant.alias` once the tenant resolved.
- `preets.authentication.transaction_started_ms` and `preets.authentication.callback_ms` once the attempt was
  consumed.
- Once a provider identity was validated:
  - `preets.authentication.freshness`: `confirmed`, `missing`, or `stale`.
  - `preets.authentication.freshness_position`: `inside`, `before_window`, `after_window`, or `missing`.
  - `preets.authentication.freshness_tolerance_ms`.

`denied` covers unqualified, mismatched, replayed, and provider-error returns. `unavailable` covers provider,
credential, store, and invalid-token failures, including a malformed `auth_time`. A freshness denial also logs the
fixed warning `Authentication freshness denied` with only `preets.tenant.alias` and
`preets.authentication.freshness`. A confirmed completion is followed in the same trace by
`SessionService.establish`. Neither signal carries the raw `auth_time`, subject, issuer, tokens, code, state, nonce,
or PKCE verifier.

#### Tenant configuration log

A rejected tenant configuration keeps the fixed message `Tenant configuration request failed`, with its existing
`_tag` and `reason`. When the alias was resolved, every rejection log is annotated with `preets.tenant.alias`, including a rejection from an unavailable configuration directory. A JSON or schema
rejection also carries `preets.tenant.config.rejected_field`: `idleTimeoutMinutes`, `warningLeadMinutes`, or
`other`. It names the field, never the value or file content. A warning lead that is not below the effective
timeout reports `warningLeadMinutes`.

#### Example verifier queries

Filter every query by the run's `service.version` and `service.instance.id`:

```text
{ resource.service.instance.id = "<run-uuid>" && name = "SessionService.refreshForTenant" && span.preets.outcome = "renewed" }
{ resource.service.instance.id = "<run-uuid>" && name = "protectRequest" } | select(span.preets.outcome, span.preets.protection.entry)
{ resource.service.instance.id = "<run-uuid>" && name = "protectRequest" && span.preets.protection.server_action != "none" } | select(span.preets.outcome, span.preets.protection.server_action, span.preets.protection.denial_cause)
{ resource.service.instance.id = "<run-uuid>" && name = "SessionService.invalidate" && span.preets.outcome = "rejected_late" }
{ resource.service.instance.id = "<run-uuid>" && name = "AuthenticationService.complete" } | select(span.preets.outcome, span.preets.authentication.freshness_position)
```

```text
{service_name="pre-ets-frontend", service_instance_id="<run-uuid>"} |= "Tenant configuration request failed" | service_version="<sha>"
{service_name="pre-ets-frontend", service_instance_id="<run-uuid>"} |= "Authentication freshness denied" | service_version="<sha>"
```

In Loki, `service_instance_id` is an index label, but `service_version` is structured metadata, so it filters after
the line selector.

#### Not emitted

| Fact                                             | Why                                                      | Verified instead                                                                                                                                                            |
| ------------------------------------------------ | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Renewal and rejection rates (metrics)            | No current claim needs a rate                            | Per-request span outcomes. Add counters when a telemetry contract needs one                                                                                                 |
| Public-path pass-through at the gate             | The gate returns before any traced operation             | Module tests and browser interaction                                                                                                                                        |
| Late activity after Redis has evicted the record | The key's TTL equals the deadline, so the record is gone | The step's trace (the verifier's own `traceparent`) shows `missing` or `expired`. Compare with `preets.session.deadline_ms` from an earlier span with the same `session.id` |
| Session reference, coordination tag, identity    | Forbidden data classes                                   | Module tests                                                                                                                                                                |

`expired` appears only when the application clock has passed the deadline before Redis evicted the key. Most late
activity therefore shows as `missing`, and it carries no `session.id`, because nothing was decoded.

## Environment

The lead owns the environment. It starts one instance of the committed head from a detached worktree, in the
background, and the verifier and the UX reviewer observe that one instance in parallel
([Running the head](skills/orchestrate/verification.md#running-the-head)).

- The instance runs in a detached worktree at the head SHA, so it is read-only with respect to the lead's branch.
- It runs on the shared local observability stack (the `otel-lgtm` service, started as the README's
  [Grafana MCP server](../README.md#grafana-mcp-server) says), with OTEL enabled and `TELEMETRY_EXPORT_TIMING=immediate`,
  the verification mode in the telemetry comments of [`packages/frontend/.env.example`](../packages/frontend/.env.example),
  which a production build must set. The application logs at `Info` and above unless `LOG_LEVEL` names another Effect
  log level, and per-request records, such as a tenant configuration read, are at `Debug`. So `LOG_LEVEL=Debug` is set as
  well, and each request emits the debug log records the telemetry contracts read. The OTLP endpoint and service-name
  settings follow the same comments.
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
  `OIDC_CALLBACK_ORIGINS_JSON`. [Selecting a tenant alias](../docs/spec/tenant_resolution/rules.md#selecting-a-tenant-alias)
  says which host selects which tenant, and the comments in [`packages/frontend/.env.example`](../packages/frontend/.env.example)
  give the settings' formats. The head instance listens on port 3000, and each observer's `app` URL is its tenant's host URL with the realm's
  synthetic user from [`pre-ets-realm.json`](../docker/keycloak/pre-ets-realm.json):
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

## Observation

The verifier drives each claim's steps against the instance. For a browser journey without browser tracing, Playwright
adds a W3C `traceparent` header that the verifier generates for each step. Server spans continue that trace, so each
step maps to a known trace ID. The verifier establishes a claim from its own step traces, its own tenant and its own
user, and treats other traffic on the instance as concurrent use. A retry needs no restart, and no new UUID.

It then queries the telemetry with the queries in the task's approved claims.
It uses the read-only Grafana MCP server configured in `.mcp.json`, as [Grafana MCP queries](#grafana-mcp-queries)
says. Under immediate timing each record leaves as it finishes, so it reads a request's trace by its trace ID (from the
`traceparent` it sent, or from one of its log records) and queries its logs right away. A trace search lists a new trace
only after the trace store's search delay, the larger of `live_store.max_trace_live` and
`live_store.max_block_duration` in its configuration: 30 seconds each on the pinned image, as
`GET http://127.0.0.1:3300/api/datasources/proxy/uid/tempo/status/config` reports. It searches after that delay, or
reads by ID.

An empty result is inconclusive until the verifier confirms that OTEL was enabled, the required configuration was
accepted, traffic occurred, and the records had time to reach the collector. Metrics leave at the end of their 60-second
interval.

With browser tracing, the instance sets `BROWSER_TRACING_ENABLED=true`, and the page exports under the instance's
`service.instance.id`. The verifier turns the harness's own `traceparent` injection off for the steps that sample
browser context. It waits for `<html data-preets-browser-tracing="started">` before a sampled step. Under immediate
timing the page exports each span as it ends, so no batch wait is needed. A fetch span ends about 300 ms after its
response, so it keeps the page open about a second after the last step before closing it.

The verifier checks that each approved telemetry row is emitted with its approved signal and attributes and only allowed
[data classes](#data-classes), and reports each row `present`, `missing` or `violated`. It also checks that no exported
attribute or log field falls in a forbidden data class. That finding is a violation, whatever the claim results are.

### Grafana MCP queries

Call `list_datasources` and use the returned UIDs. On the local `otel-lgtm` image those UIDs are `tempo`, `loki`, and
`prometheus`.

1. Traces: `search_tempo_traces` with `{ resource.service.name = "pre-ets-frontend" }`, then `get_tempo_trace` for a
   returned trace ID. Check that no span carries `url.query` or a query string in `url.full`, `http.url`, `http.target`,
   `next.span_name`, or its name; a query value there is forbidden data. Check that the trace's server resources carry no
   `host.*`, `os.*`, or `process.*` attribute; one there is forbidden data. Do not copy Authorization, Cookie, query
   values, or collector headers into the chat.
2. Logs: with OTEL enabled, use `query_loki_logs` for exported Effect logs. Local console output remains on the Next
   process. An empty result alone is not evidence that the app logged nothing.
3. Metrics: with OTEL enabled, use `query_prometheus` for Effect and Node runtime metrics. An empty result alone is not
   evidence that the app emitted none; allow for the 60-second reader interval. Resource attributes appear as
   `target_info` labels; check that none is a `host_*`, `os_*`, or `process_*` label.

### Suspending a tab

To suspend a tab for real, freeze it with the browser-protocol command `Page.setWebLifecycleState` (`frozen`, then
`active`) and bring it to the front; do not dispatch a synthetic `visibilitychange`. Chromium launched by Playwright
ignores that command and keeps every page visible, so drive a separately launched Chromium over raw CDP for these
steps, and hide the tab, by bringing another to the front, before freezing it. To see whether a resumed tab hides its
content at once, install a `MutationObserver` before suspending it that records when its protected content gains or
loses `hidden` or `inert`.

## Reply

The verifier replies to the lead with one result per claim:

| Result            | Meaning                                                                                 |
| ----------------- | --------------------------------------------------------------------------------------- |
| `established`     | The required observation was made at the verified revision                              |
| `violated`        | A meaningful violation was observed                                                     |
| `not established` | The procedure ran but did not produce a conclusive observation                          |
| `blocked`         | A prerequisite outside the change prevented the procedure, such as a missing dependency |

These are the harness results. In the `role-verifier` reply block, `result` takes its own values: `established` for
`established`, `failed` for `violated`, and `not observed` for `not established` and `blocked`. The harness result goes
on the claim's `harness result:` line, which the lead copies into the Evidence section.

The reply gives, for each claim, its result with its evidence (trace IDs or the query, or the procedure for a
non-telemetry channel) and its limits. It also gives the result of the manual procedure, each approved telemetry row as `present`, `missing` or `violated` (a `missing` or `violated` row is a blocking
finding, and the lead copies each status into the Evidence section's `Telemetry rows:` line), any forbidden data observed
(by signal and field name only, never a value), and the verified SHA. The verifier never prints credentials, cookies,
session references, tokens, or header values, even when they appear in telemetry; it reports that they appeared. The
lead copies the reply into the pull request body's
[Evidence section](skills/orchestrate/pull-request.md#evidence-section) Claims table. The reply is information for the lead and the
reviewers, not proof by itself. Raw query output and transcripts are not committed.

## Screenshots

For a visual claim, the verifier publishes a private screenshots page and names it in the reply. Screenshots are never
committed. Before publishing, look at every image, frame and excerpt for forbidden data. Synthetic fixture names,
emails and page text are expected. Anything else must not appear: credentials, cookies, session references, tokens,
OIDC codes, state or nonces in URLs, fields or developer tools; telemetry attributes that the forbidden
[data classes](#data-classes) name; and any real personal data or protected health information. Recapture rather than
redact.

## Requirements BDD runs

The full requirements suite spends over half an hour waiting in real time for session deadlines. The loop therefore runs
only the scenarios that bear on the task, and the full suite runs nightly on `main`:

| Run                | Owner | When                                                          | How                                                                                                                               |
| ------------------ | ----- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Affected scenarios | Lead  | Step 1's checks, each run                                     | `pnpm test:bdd:tags <tags>`, selected as [BDD commands](../features/README.md#run-the-scenarios-a-change-touches) describes       |
| Claim scenarios    | Lead  | Step 1's checks, for claims whose channel is requirements BDD | `pnpm test:bdd:tags <tags>` for the claims' tags, on the local head; the verifier reports the result from its `bdd results` field |
| Full suite         | CI    | Nightly on `main`                                             | The `Nightly BDD` workflow (`ci-bdd.yml`) on its schedule                                                                         |

When the check step includes BDD tags, the lead brings up the services (`pre-ets-setup services`) before the step runs, and the tags run after `pnpm build`.

- No agent runs the full suite, locally or by dispatching the workflow. A person may dispatch it on a branch, for
  example to show a harness fix before it merges.
- The nightly run catches regressions after merge. A nightly failure is a person's to triage, not a running agent's.
- A scenario outside the change's scope that fails in an agent's own run goes in the pull request body and to the lead.
  Do not patch unrelated scenarios in the pull request.

## Known limits

- Claims that need a real tenant login stay `blocked` until a feature provides one, as in #155.
- Browser telemetry records only the closed-set facts the [Browser telemetry](#evidence-channels) channel names.
  Plan anything else a person perceives, such as text, names, and what is visible, through browser interaction.
- Browser telemetry cannot record its own absence. Show that a page sends no context or loads no tracing code through
  browser interaction.
- A request sent before the readiness marker carries no browser context, and a fact recorded before it is replayed as
  a root span. Two form submits, or two router transitions, within 5 seconds leave both requests unparented. Sample
  one interaction of each kind at a time.
- Only documents under the protected `(app)` layout run browser tracing.
- Assistive-technology observations remain a person's manual check. The verifier can report what the accessibility
  tree exposes, which does not establish what a screen reader announces.

## Troubleshooting

- Browser telemetry missing while server telemetry arrives: the page exports straight to the collector, so the collector
  must accept the CORS preflight from the observer's tenant origin. The local `otel-lgtm` receiver allows every
  `http://*` origin. Check it from a shell with the verifier's origin, or the UX reviewer's; expect `204` with
  `Access-Control-Allow-Origin: http://springfield.localhost:3000`:

  ```sh
  curl -si -X OPTIONS http://127.0.0.1:4318/v1/traces \
    -H 'Origin: http://springfield.localhost:3000' \
    -H 'Access-Control-Request-Method: POST' \
    -H 'Access-Control-Request-Headers: content-type'
  ```
