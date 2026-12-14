# Requirements BDD

Executable acceptance scenarios live under [`tests/bdd/requirements/`](../tests/bdd/requirements/).
They observe a running Next.js application over HTTP and in Chromium for missing-page and forbidden-page presentation,
real-provider delegation, renewal by qualifying activity, shared logout across tabs, and session expiration and
recovery journeys.
Tests never connect to Redis or other backing services directly; Compose (or CI services) may still run for the app process.

Before authoring or reviewing scenarios and their steps, read the Conventions of the requirements BDD
[author](../.agents/skills/requirements-bdd-author/SKILL.md#conventions) or
[review](../.agents/skills/requirements-bdd-review/SKILL.md#conventions) skill. Reference requirements in current
`origin/main` using requirement-ID tags. Feature-level `@partial` describes intermediate evidence; those
scenarios still run and must pass. Review both scenario prose and step assertions within the approved promise.

All BDD evidence runs as Cucumber scenarios from `.feature` files. Do not add direct Playwright or
`node:test` journeys beside them; browser automation belongs in step definitions and `tests/bdd/support/`.

The historical Spec Kit capability suite has been removed. Surviving dispositions for retired
scenarios remain in the [migration ledger](TRACEABILITY.md) (not an active runner).

## Run

From the repository root, start the tracked Keycloak realm and wait for discovery before successful initiation
scenarios. The runner never manages Compose. Redis may run for other application capabilities; initiation itself
does not use it:

```sh
docker compose up -d keycloak
curl --fail http://127.0.0.1:8080/realms/pre-ets/.well-known/openid-configuration
```

Install Chromium before runtime scenarios:

```sh
pnpm test:bdd:dry
pnpm exec playwright install chromium
pnpm test:bdd
```

`REDIS_URL` defaults to `redis://127.0.0.1:6379` for the owned Next process. That process otherwise takes its
server configuration from the shell and `packages/frontend/.env.local`, so OTEL needs either `OTEL_SDK_DISABLED=true`,
which CI sets, or both `OTEL_EXPORTER_OTLP_ENDPOINT` and `OTEL_SERVICE_NAME`; the telemetry comments in
[`packages/frontend/.env.example`](../packages/frontend/.env.example) describe these settings. To export a run's
traces and logs to the local stack, run the scenarios through `pnpm test:telemetry`, which supplies both. Each scenario owns a
temporary tenant directory and explicit callback origins/loopback permission. Cleanup removes only that
scenario's resources. The registered `http://springfield.localhost:3000` and
`http://shelbyville.localhost:3000` callback origins do not follow Next's random transport port or logical
`example.test` request Hosts. Success scenarios require the tracked real Keycloak clients and Redis: a fresh
provider return establishes a stored session that admits the application entry. Diagnostics, raw root routing and
tenant rejection need no reachable provider. The stale-freshness scenario uses the realm's
`stale-auth-time-web` client and the provider-cancel scenario its `consent-web` client; Keycloak imports the realm
only on first boot, so recreate an older local
container (`docker compose up -d --force-recreate keycloak`) after the realm file changes.

| Command                       | Evidence                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------- |
| `pnpm test:bdd:dry`           | Parse features and discover step bindings; no runtime evidence                        |
| `pnpm test:bdd:tags "<expr>"` | Run only the scenarios matching a tag expression, against the last frontend build     |
| `pnpm test:bdd`               | Build the frontend, then run HTTP and browser scenarios against an owned Next process |

### Run the scenarios a change touches

The full suite takes over half an hour, mostly real-time waits for session deadlines. While changing code, run only
the scenarios the change affects, selected by tag:

```sh
pnpm --filter @pathableai/pre-ets-frontend build   # after any application change
OTEL_SDK_DISABLED=true pnpm test:bdd:tags "@preets-session-005 or @preets-session-013"
```

Select scenarios by tag or by `--name`, never by feature path. `cucumber.mjs` already sets `paths`, and the
command-line paths are added to it, so passing a `.feature` file runs the whole suite. The affected scenarios are:

- those tagged with the requirement IDs the change adds or touches
- those that use a step definition the change edits. `pnpm test:bdd:dry --format usage` lists each step definition
  with the scenario lines that use it.

A change to `tests/bdd/support/`, `cucumber.mjs`, or the world and hooks affects every scenario. Run a representative
tag for each feature it touches; the nightly run covers the rest, as
[Requirements BDD runs](../.agents/verification-harness.md#requirements-bdd-runs) describes.

After a frontend build, `pnpm test:bdd:smoke` runs the separate application-level
[on-site production safeguard](../tests/bdd/smoke/onsite-production.feature).
It is not requirements-backed evidence or a test of production ingress blocking.

Optional `@development` selects `next dev`; otherwise scenarios use production `next start`.
`pnpm test:bdd` builds the frontend first so that production output matches the installed Next.js.
Dependency tags such as `@redis` are not required—the app receives `REDIS_URL`
whenever the harness starts it.

Steps use unfollowed HTTP for status/content claims: root 307 is separate from the tenant-dependent login
response. Chromium follows native redirects through a scoped proxy that preserves application Hosts and leaves
external provider destinations intact; it establishes missing-page and forbidden-page presentation, real provider
arrival, and the session expiration and recovery journeys. Those journeys wait in real time for server deadlines; only
the page's clock may be controlled, as the step guidance's controlled browser time section describes.
Permission-denial scenarios require a non-root user and a filesystem that enforces Unix permissions;
the setup checks that access is actually denied before asserting an application response.
See [step guidance](../tests/bdd/steps/README.md).

CI provisions the pinned real Keycloak realm with bounded readiness and cleanup. It runs requirements BDD
and the production safeguard smoke nightly at 06:17 UTC on `main`. The nightly run sets `BDD_PARALLEL=4`, so four
Cucumber workers run scenarios at once; `cucumber.mjs` lists the features that wait longest first so they start early,
and a feature whose scenarios wait for minutes belongs in that list. Workers never run two `@development` scenarios
together. CI also loads `--plugin ./tests/bdd/support/progress-log.ts`, which logs each scenario's start, steps, and
result to stderr as they happen, with a heartbeat every two minutes; add the same flag to a local run to see the same
log. Runs are serial unless `BDD_PARALLEL` is set.
Manual dispatch may also run it on another branch, for example to show a harness fix before it merges;
there is no CI dry-run job.

## Gherkin linting and formatting

Run `pnpm lint:gherkin` for structural checks, `pnpm format:gherkin:check` to check
formatting, and `pnpm format:gherkin:write` to apply formatting. These commands target
only `tests/bdd/requirements/**/*.feature`; historical material is excluded. Root lint
and formatting commands include these checks, and CI Quality enforces them.

Linting rejects duplicate feature names, duplicate scenario names within a feature,
duplicate tags, empty files/backgrounds, files without scenarios, unnamed
features/scenarios, outlines without examples, and unused outline variables.
Structural violations require manual correction, including when running `pnpm lint:fix`.
The linter also enforces its mandatory parser-safety rules. Optional prose, size,
tag-policy, step-order, and formatting rules are not enabled.

Prettier with the Gherkin plugin formats feature files using two-space indentation,
LF endings, and a 120-column preference, independently of other Prettier settings.
Staged active features are linted before formatting; only supplied staged filenames
are processed. Cucumber dry-run discovery remains necessary to validate parsing and
step bindings; neither linting nor formatting establishes runtime behavior.
