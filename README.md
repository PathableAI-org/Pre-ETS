# Pre-ETS

A new service grounded in our client’s Pre-ETS operations.

## Setup

Use the Node.js version pinned in [`.node-version`](.node-version) and the pnpm
version declared by `packageManager` in [`package.json`](package.json). Select that
Node version with your preferred version manager, then install the declared pnpm
version if needed.
Run `pnpm install` from the repository root. For a reproducible installation, use
`pnpm install --frozen-lockfile`.

## Workspaces

- `packages/frontend` (`@pathableai/pre-ets-frontend`): Next.js 16 App Router
  application with PathAble React components.
- `packages/backend` (`@pathableai/pre-ets-backend`): independent Effect HTTP process.
- `packages/domain` (`@pathableai/pre-ets-domain`): shared, host-independent Effect
  schemas. Applications depend on it when they use those contracts.

The frontend is an SSR-first Next.js app. Run
`pnpm --filter @pathableai/pre-ets-frontend dev` or `pnpm dev:frontend` for
local development. `pnpm build` compiles the backend into `dist` and emits the
frontend production output into `.next`. After a production build,
`pnpm start:frontend` serves that Next.js output. After building, run
`pnpm start:backend` to serve `GET http://127.0.0.1:3001/healthz` (HTTP 200,
`ok`). Set `BACKEND_PORT` to an integer from 1 to 65535 to change the local
port; an invalid value prevents startup. The backend binds to `127.0.0.1` and
stops on process shutdown. `/healthz` reports process liveness only: it does
not check the database or establish readiness for domain requests. The backend
does not expose visit endpoints by default.

The synthetic on-site create route is disabled by default. For local development
only, apply the backend Flyway migrations to an isolated Postgres database, set
`NODE_ENV=development`, `BACKEND_ENABLE_DEV_VISIT_WRITE=true`, and a local
`BACKEND_DATABASE_URL` in the backend process environment, then start the backend.
The listener remains bound to `127.0.0.1`; setting the flag outside development
prevents startup. Never proxy or deploy this unauthenticated route, or put real
participant information in it. Until backend identity and authorization are
designed, `coachId`, `tenantId`, and `participantRef` must be synthetic-prefixed
placeholders, not verified identities. Do not commit database credentials.

`POST http://127.0.0.1:3001/visits` accepts JSON with those three references and
an explicit UTC `startedAt` string; `endedAt` and each of `purposeOfVisit`,
`observations`, `interventions`, and `nextSteps` are optional. It returns `201`
with only `{ "id": "<database-generated UUID>" }` after the insert succeeds,
`400` for invalid input, or `500` for a database failure. There is no read
endpoint, verified ownership, or automatic retry. This local experiment does
not fulfill the authorized visit workflow in issue #195.
The create route also rejects nonlocal `Host` or `Origin` headers and requests
without a JSON content type before reading the body or invoking the store.

All packages are private; the npm scope identifies ownership, not publication.

### On-site progress report feedback prototype

Use the existing static tenant settings to start the frontend without changing
its startup runtime. In PowerShell, from the repository root:

```powershell
$env:TENANT_RESOLUTION = 'static'
$env:TENANT_CONFIG_DIR = (Resolve-Path -LiteralPath 'fixtures/tenant-config').Path
$env:TENANT_STATIC_ALIAS = 'springfield'
$env:OTEL_SDK_DISABLED = 'true'
corepack pnpm --filter @pathableai/pre-ets-frontend exec next dev --hostname 127.0.0.1
```

Open `http://127.0.0.1:3000/_test/onsite` to review a sample electronic version
of the on-site job-coaching progress report and service log. This explicitly
public preview uses the existing `/_test/*` exception, is available only in
development, and requires a valid selected tenant. It needs no Docker, Redis,
or Keycloak. Equivalent local settings may live in the gitignored
`packages/frontend/.env.local` instead.

The form uses synthetic example information and an interactive visit timer for
visual feedback. Edits are browser-only and disappear on reload. Its duration
display is a demo estimate, not an approved service-hours calculation; typed
signature placeholders do not sign or submit a report. Do not enter real
participant information.

### CVR attendance demo

After setup, run these commands from the repository root in a fresh PowerShell
session. Demo-only mode skips the session runtime in development, so this preview
needs no Redis, Keycloak, tenant configuration, or backend.

```powershell
pnpm --filter @pathableai/pre-ets-frontend-services build
$env:PREETS_DEMO_ONLY = 'true'
$env:OTEL_SDK_DISABLED = 'true'
pnpm --filter @pathableai/pre-ets-frontend exec next dev --hostname 127.0.0.1 --port 3031
```

Open `http://127.0.0.1:3031/demo/overview`. Use the navigation in one tab:
start West Loop under Transportation, pick up Grace Kim, confirm the CVR building
stop, verify her arrival at the desk, then mark her present in Digital Skills.
Try a mobility checkpoint for Isaiah Davis or a shift at Cedar Packaging for
Zara Ahmed. Review their histories in Overview. Advance the clock to see overdue
checkpoints. Reset Demo or reload to restore the 9:00 AM scenario.

Use fictional information only. Attendance and notes live in tab memory.
The demo models proposed staff workflows; timings are illustrative. Stop the
server and start normally in a fresh shell to use session-backed pages.

### CVR spreadsheet demo

Use the pinned Node.js and pnpm versions from [Setup](#setup). From a clean
checkout at the repository root, get the demo branch and install its dependencies:

```sh
git fetch origin
git switch feat/cvr-spreadsheet-demo
pnpm install --frozen-lockfile
pnpm --filter @pathableai/pre-ets-frontend-services build
```

Start the local server in a fresh shell. No Redis, Keycloak, tenant setup or
backend is required in demo-only mode.

**Windows (PowerShell)**

```powershell
$env:PREETS_DEMO_ONLY = 'true'
$env:OTEL_SDK_DISABLED = 'true'
pnpm --filter @pathableai/pre-ets-frontend exec next dev --hostname 127.0.0.1 --port 3031
```

**macOS or Linux (bash or zsh)**

```sh
PREETS_DEMO_ONLY=true OTEL_SDK_DISABLED=true pnpm --filter @pathableai/pre-ets-frontend exec next dev --hostname 127.0.0.1 --port 3031
```

Open `http://127.0.0.1:3031/_test/cvr-spreadsheet` on the same computer.
Check-in opens with 20 fictional participants. Try marking Nia Patel present,
then open her history in Overview. To try a different roster:

1. Select **Import roster**. Download an example and choose the downloaded
   file, or use an Excel `.xlsx` workbook or UTF-8 `.csv` with just a `Name`
   column. Use fictional data only, up to 1 MB and 200 people.
2. Choose the worksheet and heading row if needed. Match a full name or first
   and last names. IDs are optional; missing IDs receive temporary demo IDs.
3. Select **Continue to schedule**. If schedules are incomplete, choose fictional
   assignments or enter them manually. Expand a row to correct errors or edit
   suggestions. Times are Eastern; demo work shifts last four hours.
4. **Start new demo day** replaces the current roster and clears its attendance.
   To keep the current day, cancel instead. For the six-person template, start
   Blue Line, pick up Riley Park, drop them off, then confirm building arrival
   and classroom attendance separately. Independent travelers skip pickup.

The browser reads the file locally and never writes attendance back. Reload or
reset to clear the imported day and restore the sample. Stop with Ctrl+C and
use a fresh shell for normal development.

### CVR on-site attendance walkthrough

Use `git switch feat/cvr-staff-sign-in` in place of the branch switch in the
[spreadsheet setup](#cvr-spreadsheet-demo). Follow the same install, build and
local server commands. Open either link on that computer:

- [Sample day](http://127.0.0.1:3031/_test/cvr-flow/sample) opens with six fictional
  participants at different stages. Follow Riley Park from start to finish.
- [Empty roster](http://127.0.0.1:3031/_test/cvr-flow/empty) opens with zero
  participants. Select **Import roster** and try the Excel or CSV example, or
  choose a fictional names-only file. Check the columns and schedule, then select
  **Start new demo day**. Everyone starts with no attendance recorded.

Both links open **Staff sign-in**. Choose a fictional profile, then use **Sign out**
to hand the same day to the next staff member in this tab. No password is needed.

1. **Arrival:** Choose Renee or Sam at the front desk. Check Riley in.
2. **Group:** Sign out and choose Alex or Dana. In the fictional walkthrough,
   mark Riley present too early, select **Undo group** beside Riley, then mark
   Riley present when they join Peer Support. Open **History** to see the correction.
3. **Work:** Switch to Jordan or Casey, a job coach. Select **Mark at work**.
   After arrival, Group and Work can be recorded independently, in either order.
4. **Departure:** Switch back to the front desk and select **Departure** to check Riley out.

Expand a participant’s name to review who recorded each entry or correction.
Undo is available beside the latest active entry in its assigned area. A reminder
after Group does not block departure. The sample uses a simulated Eastern clock
on December 15, 2026. It advances to the next scheduled step or by at least one
minute per action, including corrections. Prefilled events are labeled **Sample**.
Imported days use the live Eastern clock and have no walkthrough prompts.
Use fictional data only. Profiles simulate roles without verifying identity.
Files are read locally. Signing out keeps the roster and history in tab memory.
Reset restores the starting roster. Reload also signs out.

Every profile can open **Roster** to search the whole day by name, ID or
counseling group. Scheduled counseling is separate from the last recorded
attendance event. Neither verifies a participant’s current location. Open
**History** for earlier entries and corrections; record changes in the assigned
area. With this demo running locally on port 3031 and Chromium already available,
run `pnpm test:cvr-demo` from the repository root for the browser checks.

### Local external services

Docker Compose provides Redis, Keycloak, and Postgres while the application
processes stay on the host. Copy the local environment template before starting
a service:

```sh
cp .env.example .env
```

In PowerShell, use `Copy-Item .env.example .env`. Generate two different
machine-specific passwords by running this command twice, then put one value in
`KC_BOOTSTRAP_ADMIN_PASSWORD` and the other in `POSTGRES_PASSWORD`:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Compose resolves required variables for the entire model, so both passwords
must be set even when starting only Redis and Keycloak or another subset of
services. It fails fast when either password is blank. Do not reuse these local
credentials in another environment, and do not pass the blank `.env.example`
directly to `docker compose`.

To start Postgres and apply the backend's synthetic migration demonstration:

```sh
docker compose up -d --wait postgres
docker compose --profile tools run --rm flyway migrate
docker compose --profile tools run --rm flyway validate
```

The Compose file and migrations are the shared setup; the local database is not
exposed as a public URL. See [local services](docker/README.md) for what to do when a
service does not behave as expected.

#### Frontend pages

The root asks the session-presence service before tenant lookup and redirects to
`/auth/login`. That public page resolves the tenant and prepares an OIDC code request
with PKCE, state, nonce and `max_age=0`, then redirects to the selected provider.
Start Redis and Keycloak for the tracked synthetic tenant fixtures:

```sh
docker compose up -d --wait redis keycloak
curl --fail http://127.0.0.1:8080/realms/pre-ets/.well-known/openid-configuration
```

Set `OIDC_CALLBACK_ORIGINS_JSON` and the local-only
`OIDC_ALLOW_INSECURE_LOOPBACK=true` in the frontend environment as the comments in
[`packages/frontend/.env.example`](packages/frontend/.env.example) describe; identity provider
setup is in [local services](docker/README.md#keycloak). Then run `pnpm dev:frontend` and open
`http://localhost:3000/`. Login stores a bounded, one-time recovery attempt in Redis
before redirect and writes only an opaque callback-path correlation cookie. A validated
callback returns an empty 204 and clears correlation; it still creates no authenticated
application session or protected access. Public diagnostics and the development preview
remain independent of provider availability, but production frontend readiness now
requires Redis. Requirements BDD needs both Redis and the real Keycloak realm; its CI job,
nightly on `main` or manually dispatched on any branch, provisions both dependencies after building.

Optional local OpenTelemetry + Grafana uses Compose profile `observability`
(service `otel-lgtm`). The telemetry settings and operating modes are in the comments of
[`packages/frontend/.env.example`](packages/frontend/.env.example); agents query it through
the [Grafana MCP server](#grafana-mcp-server).

#### Grafana MCP server

Agents read local traces, logs and metrics through the read-only Grafana MCP server. It
needs `uvx`, the `otel-lgtm` service and a frontend started with telemetry on:

```sh
docker compose --profile observability up -d --wait otel-lgtm
```

Grafana is at `http://127.0.0.1:3300`, and the server reaches it there
(`GRAFANA_URL`) as the anonymous Viewer that Compose configures. If a query tool
returns 403, create a read-only Grafana service account token and set
`GRAFANA_SERVICE_ACCOUNT_TOKEN` in your environment; never commit it.

The server is declared three times: [`.mcp.json`](.mcp.json) for Claude Code and GitHub
Copilot, [`.cursor/mcp.json`](.cursor/mcp.json) for Cursor and
[`.codex/config.toml`](.codex/config.toml) for Codex. The three configurations stay
identical: edit the repository-root `.mcp.json` first, then copy the change to the other
two. No check enforces this. Each client asks you to approve the server once, and Codex
reads project `.codex/` configuration only once the checkout is trusted.

### Local tenant resolution

Copy `packages/frontend/.env.example` to `packages/frontend/.env.local`
(gitignored). Set `TENANT_CONFIG_DIR` to an absolute directory of `{alias}.json`
files, keep `TENANT_RESOLUTION=static`, and set `TENANT_STATIC_ALIAS` to the
alias of one of those files. Restart the frontend after editing `.env.local`
or a tenant file.

`GET /_test/tenant-config` returns the selected tenant JSON. Host mode requires
`BASE_HOSTNAME` and reads `{alias}.${BASE_HOSTNAME}`. See
`packages/frontend/.env.example`.

```sh
pnpm dev:frontend
```

Open `http://localhost:3000/` to begin tenant-specific OIDC initiation.

The Effect v4 backend currently exposes a liveness route. Authenticated client
workflows are not implemented yet.

## Effect developer setup

Frontend-services, backend, and domain use the coordinated Effect pins in the named
`effect` catalog in [`pnpm-workspace.yaml`](pnpm-workspace.yaml). Those three
workspaces enable the Effect language-service plugin. The Next.js app does not.
Product ownership stays split by process: `packages/frontend-services` owns
tenant configuration, OIDC, and temporary session state for the Next process;
the Next app owns presentation and calls that package; backend owns the Effect
REST domain layer; domain owns reusable schemas.

Install dependencies from the repository root:

```sh
pnpm install --frozen-lockfile
```

Read the available local Effect v4 checkout's `LLMS.md`, then its task-relevant linked
examples/source. A common local path is `~/.local/share/effect-solutions/effect-v4`.
Check its revision and verify APIs against the owning workspace's installed Effect
declarations/source: a local checkout may be ahead of the installed version. Use
official external documentation only for local gaps. The
[coding rules](AGENTS.md#coding-rules) in the root agent guidance and each Effect
workspace's `AGENTS.md` hold the conventions for application code.

If no suitable checkout is available, optionally clone source at the tag matching
the installed frontend Effect version:

```sh
effect_tag="effect@$(node -p "require('./packages/frontend-services/node_modules/effect/package.json').version")"
mkdir -p ~/.local/share/effect-solutions
git clone --depth 1 --branch "$effect_tag" \
  https://github.com/Effect-TS/effect.git \
  ~/.local/share/effect-solutions/effect-v4
```

If that directory already exists, inspect it or choose a different location rather
than overwriting it. Prefer the installed package declarations when docs disagree.

For VS Code/Cursor, select **TypeScript: Select TypeScript Version → Use Workspace
Version**. The repository's editor settings already point at the local SDK.
Effect diagnostics are already enforced without patching: each Effect workspace's
`pnpm lint` runs `lint:effect`, which fails on any language-service warning or
error. To also get them from the compiler, manually patch the local
TypeScript installation and inspect the result:

```sh
pnpm exec effect-language-service patch
pnpm exec effect-language-service check
pnpm exec effect-language-service diagnostics --project packages/backend/tsconfig.json
pnpm exec effect-language-service diagnostics --project packages/frontend-services/tsconfig.json
```

The current workspaces share the root TypeScript installation. If that changes,
patch each Effect workspace's resolved installation with `patch --dir <path>`.
Repeat after TypeScript or language-service updates; restart the editor's TypeScript
server and clear affected `.tsbuildinfo` caches if diagnostics remain stale.
The upstream `check` command can exit successfully when unpatched, so confirm its
output reports both compiler modules patched. In patched `tsc`, errors block
and warnings stay visible without blocking; `lint:effect` blocks on both.
Installation continues to prepare Husky only.

## TypeScript

Run `pnpm typecheck` to check the workspaces without emitting application output,
and `pnpm build` to compile them. The frontend typecheck builds
`@pathableai/pre-ets-frontend-services`, runs `next typegen`, then `tsc`; its
build emits `.next`. Frontend-services, domain, and the backend use `tsc` and a
`dist` directory. Each workspace also exposes `build` and `typecheck`;
for example, `pnpm --filter @pathableai/pre-ets-backend typecheck`. Rebuild the
frontend after source changes before `pnpm start:frontend`. `pnpm dev:frontend`
builds frontend-services, then runs its TypeScript watch beside `next dev`.

Workspaces inherit `tsconfig.base.json`, which extends `tsconfig.effect.json`.
Strict checks apply equally to non-Effect code. Frontend-services, domain, and
the backend use NodeNext compilation and explicit `.js` extensions in relative
imports. Frontend-services maps `next/server` and `next/navigation` in its
`tsconfig` so those imports stay extensionless; a `.js` suffix breaks the Next.js
production build. The frontend overrides those settings for the Next.js App Router
(`jsx: "preserve"`, DOM libs, and bundler module resolution) and keeps the
Next.js plugin. It does not enable the Effect language-service plugin.
Frontend-services, domain, and backend build configs enable emission and source
maps without weakening type checks.

## ESLint

`pnpm lint` checks the root JavaScript files first, then delegates to each
workspace’s `lint` script. `pnpm lint:fix` follows the same sequence with automatic
fixes. Run a package independently with, for example,
`pnpm --filter @pathableai/pre-ets-frontend lint`.

Each package’s `eslint.config.js` imports the root configuration and sets its own
TypeScript project directory. Shared rules include strict and stylistic typed
checks, natural sorting, and consistent type imports. JavaScript configuration
files are checked without a TypeScript project. The frontend workspace adds
React Hooks and Next.js plugin rules plus browser globals for `*.tsx`. Add
package-specific extensions in the owning workspace; keep common rules at the
root. The root config includes the Effect conventions in `eslint.effect.js`, so every workspace
inherits them.

## Fallow

Each workspace's agent guidance holds its architectural boundaries and the Fallow
commands for them, such as the frontend's
[Fallow boundaries](packages/frontend/AGENTS.md#fallow-boundaries). Shared configuration
uses semantic duplication mode. Similar-code review is advisory.

Run `pnpm check:unused` for dead-code, dependency, and architecture findings, and
`pnpm check:health` for function complexity. Each root command runs the matching
`fallow:unused` or `fallow:health` script in the root and every workspace in
parallel, completing all scopes and failing if any scope fails. Each workspace
owns its `.fallowrc.json` and local `fallow:unused`, `fallow:health`, and
`fallow:audit` scripts. Run a workspace independently with
`pnpm --filter @pathableai/pre-ets-frontend fallow:unused`.

The root configuration excludes `packages/**` and owns repository-level tests,
BDD support, and tooling. The backend configuration uses `src/main.ts` as its
runtime root and follows its import of the `src/index.ts` application routes.
Frontend production code counts as live only when reachable from
Next.js framework entry points, including routes, layouts, proxy, and instrumentation.
Library files, ordinary helpers under `app`, and server-action modules must be
imported by reachable app code. Imports from unit tests or repository BDD
fixtures do not establish frontend production liveness.

Frontend production mode applies only to dead-code analysis, so audit health and
duplication checks still include frontend tests and tooling files. Backend and root
analysis retain their normal test/tooling reachability. No frontend source-directory
glob grants automatic liveness.

Run `pnpm fallow` for full analysis of root-owned files, or
`pnpm --filter @pathableai/pre-ets-frontend exec fallow` for full frontend analysis.
To audit all scopes against an available Git base, run
`FALLOW_AUDIT_BASE=origin/main pnpm check:changes`. CI uses the same dispatcher with
its event's base commit, so every scope compares against the same base.

The root configuration declares the dprint npm plugins and the Effect language-service
schema dependency as tooling references that Fallow does not resolve from their
configuration strings.

Shared Fallow configuration enables type-aware analysis for every scope. Each scope
uses its own `tsconfig.json` in best-effort mode: root tests, and the frontend,
backend, and domain typecheck projects. Compiler-option bases and package emit
configs stay out of that pass. The root declares the `fallow-type-aware` companion at
the same exact version as `fallow`, which no longer installs it. Without it, Fallow
reports conservative syntactic findings, such as class members used only through a
React ref. Type-aware analysis confirms symbol use for Fallow
findings. It does not replace `pnpm typecheck`. When the checker result is partial
or unavailable, the original finding remains and is not evidence that the symbol
can be deleted. `private-type-leaks` is an error, so an exported signature
must name an exported type.

## Claude Code guardrails

[`.claude/settings.json`](.claude/settings.json) enforces part of the agent guidance for
every Claude Code session. It denies force pushes, `git reset --hard`,
`gh stack modify`, interactive `gh stack submit`, environment dumps, and reads of
`.env` files other than `.env.example`, and GitHub auto-merge routes. It allows
without a prompt only the exact merge-queue request
`gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/<number>/merge-async -f merge_action=merge_queue`.
A PreToolUse hook, `scripts/claude/merge-command-hook.ts`, denies other forms of
that request, asks for any other command that could send a `merge-async`
request (one that mentions it and runs `gh`, `curl` or `wget`, outside heredoc
prose), and allows the exact form. It also allows, with no prompt, a read of that request's status,
`gh api repos/PathableAI-org/Pre-ETS/pulls/<number>/merge-async/<request id>`, where the id is the request's UUID
and the only other argument is at most one single-quoted `--jq` or `-q` filter of field paths such as `.status` or
`.status // .state`, when that read is the whole command. It asks about a read inside a compound command, such as a
polling loop, like any other merge-async command. Prose that only mentions `merge-async`, such
as a pull request body written through a heredoc, gets no prompt. It prompts before other merges (`gh pr merge`, the direct
merge endpoint), unstacking, remote branch deletion, and edits to check
configuration and to the settings file. Routine
read-only and check commands run without a prompt. Rules match command text,
so they stop the usual form of a command and are not a security boundary; the
written guidance still governs. It also enables the `pathable-engineering` plugin from the
[PathAble plugin marketplace](https://github.com/PathableAI-org/agent-plugins), whose skills hold the shared
verification practice. Codex and Cursor do not read the settings file, so the orchestrate loop runs only in Claude
Code. Codex and Cursor stay available to a person outside the loop; their work enters it only as local commits that a
Claude Code lead session sends through the reviewers before it pushes. Put personal
overrides in the gitignored `.claude/settings.local.json`.

The settings pin that marketplace's `ref` to the full 40-character SHA of one agent-plugins release commit, so every
session resolves the same plugin versions: currently `cd2763050831165918f86c2bc6de53752c34e97e`, which carries
`formal-specs` 0.11.0 and `pathable-engineering` 1.0.0. To bump the plugins:

1. Change the `ref` of the `pathable` marketplace in [`.claude/settings.json`](.claude/settings.json) to the full SHA
   of the new release commit, and the SHA and versions in this paragraph.
2. Update the plugin versions and skill names the guidance names, and bring the guidance that restates a plugin rule,
   such as the [requirements guide](docs/requirements/README.md), in line with the new release.
3. Run the checks in [Before committing](AGENTS.md#before-committing), the spec check and `pnpm spell:spec`.

## Renovate

`renovate.json` follows the update policy in `next-level-preets`, including groups
for Effect, React/Next, PathAble, ESLint, dprint, Prettier, Git hooks,
OpenTelemetry, tests, Docker, and GitHub Actions dependencies. Rules for tools not
yet installed remain inactive until
those dependencies exist. Node pins, Node types, and package engines are grouped.

Updates run outside office hours in America/New_York, with lockfile maintenance
on Saturdays between midnight and 4 a.m. All Renovate PRs, including major upgrades
and lockfile maintenance, are eligible for squash automerge after checks pass.
GitHub performs the automerge (`platformAutomerge: true`, `ignoreTests: false`):
it adds the pull request to the merge queue, which merges it once the required
`CI result` check passes on the merge group. TypeScript major upgrades remain
disabled pending lint compatibility. Lockfile maintenance skips Renovate's
one-day minimum release age, whose `renovate/stability-days` status never passes
without a release timestamp; pnpm's `minimumReleaseAge` enforces the same
cooldown when it regenerates the lockfile.

Non-major ESLint updates include TypeScript, `typescript-eslint`, ESLint plugins,
and `globals` so the compiler and lint integrations can be reviewed together.
The `typescript-eslint` umbrella package owns its matching parser and plugin
versions. dprint and its plugins, Prettier and its plugins, and Git hook tooling
have separate update groups. OpenTelemetry API, SDK, experimental packages,
instrumentation, and semantic conventions share one group, including majors, so
a single release line is updated together. `@effect/opentelemetry` remains in
the Effect group. OpenTelemetry versions must stay inside that wrapper's peer
ranges, and packages it does not name, such as `sdk-node`, the OTLP exporters,
and contrib instrumentations, reach the next SDK through their own dependencies.
Renovate therefore opens pull requests only for OpenTelemetry patch updates.
Minor and major updates wait for approval on the Dependency Dashboard; bump the
whole OpenTelemetry catalog by hand in the change that upgrades Effect to a
wrapper whose peers accept them. React/Next and Vite/Vitest retain their existing
groups, including Vitest companion packages.

Node types remain declared at the root and grouped with the Node runtime. Keep
the types major aligned with the supported runtime. A catalog does not constrain
transitive dependency resolutions; add a scoped override only when a concrete
compatible dependency edge needs it.

npm updates wait one day plus a one-hour publication buffer before becoming
eligible. pnpm enforces the one-day release age for direct and transitive
dependencies; Renovate runs `pnpm dedupe` after lockfile updates. An independently
published transitive dependency can still delay installation. Wait for it to age
instead of routinely adding release-age exceptions.

The named `effect` catalog in `pnpm-workspace.yaml` owns exact versions for core
Effect and its runtime/test integrations. Workspace manifests reference
`catalog:effect`. Review the catalog entries together: grouping does not guarantee
peer compatibility, and pnpm rejects incompatible peers. Integration updates must
wait until a compatible core release is published. The parent-specific override in
`pnpm-workspace.yaml` keeps the Node integration on its matching shared-platform
implementation; its declared range otherwise admits shared-platform releases with
incompatible core peers. Reassess this override when updating the Node package.

Release-age exceptions should be temporary and version-specific. Remove an
exception once its release has aged sufficiently. `minimumReleaseAgeExcludePrune`
automatically removes versions no longer resolved by the written lockfile; it does
not remove exceptions just because their releases have aged. Keep the existing
lockfile when updating dependencies and let pnpm regenerate it.

The Renovate GitHub App must have access and merge permission for this repository.
Renovate's platform automerge needs the repository's "Allow auto-merge" setting
turned on, and respects branch rules and the merge queue. Keep CI and required-check rules configured;
Renovate's [automerge documentation](https://docs.renovatebot.com/key-concepts/automerge/)
describes merge prerequisites and troubleshooting. The policy takes effect once
`renovate.json` is merged into the default branch.

Validate configuration without adding Renovate as a project dependency. The command
pins a mature validator release so validation is reproducible:

```sh
pnpm --package=renovate@44.145.3 dlx renovate-config-validator --strict --no-global renovate.json
```

On environments without Renovate’s optional native RE2 module, the validator
falls back to JavaScript regular expressions and warns that regex validation may
be less accurate. The initial strict repository-config validation passed using
that fallback; the custom Node regex is unchanged from the reference repository.

## Formatting

Run `pnpm format:check` to verify formatting or `pnpm format:write` to apply it.
Each root command checks or formats top-level files, `.github`, and `docs` first, then
delegates to the same script in every workspace. Each package owns a `dprint.json` with
`extends: "../../dprint.json"`, inheriting the root settings and plugins while allowing local
overrides. Run a package independently with
`pnpm --filter @pathableai/pre-ets-frontend format:check`.

The shared style follows Effect: two spaces, 120 columns, LF newlines, double
quotes, no optional semicolons, and no TypeScript trailing commas. ESLint and
Perfectionist own sorting; dprint preserves import and export order. Keep shared formatting policy at the root. After code
changes, run `pnpm lint:fix`, then `pnpm format:write`, and verify both checks.

On Windows, Git's `core.autocrlf=true` may check out tracked LF files with CRLF
endings. In that case, `pnpm format:check` can report "Text differed by line
endings" even for untouched files. Use an LF-preserving checkout for the full
check; `pnpm exec dprint check <changed-file>` can help distinguish changes to
your files from this checkout issue. Do not commit unrelated line-ending churn.

The CLI and TypeScript/JavaScript, JSON/JSONC, Markdown, and YAML plugins are
pinned in pnpm and updated through Renovate’s lint-and-format group. Formatting
loads plugins from installed dependencies without fetching plugin versions. pnpm
allows only dprint’s required executable installation script. Generated output, Next.js `next-env.d.ts`, and the pnpm lockfile are excluded.
`renovate.json` uses JSONC-compatible syntax to retain policy comments while
allowing dprint formatting.

## Git hooks

Husky is installed at the repository root. `pnpm install` runs the `prepare` script
to configure Git to use `.husky/_`; hook definitions live in `.husky/`, and
generated launchers stay ignored. Run `pnpm prepare` to reinstall the hooks when
needed. No global Git configuration is changed.

The pre-commit hook runs `pnpm exec lint-staged` once from the repository root.
Each workspace’s `lint-staged.config.js` imports the root defaults. lint-staged
selects the nearest configuration for each staged file and runs tasks in that
configuration’s directory, so ESLint and dprint use the owning workspace’s settings.
Do not force a root `--config` or `--cwd`, or run separate lint-staged processes
per workspace.

Staged JavaScript and TypeScript files run through ESLint fixes, then dprint.
JSON/JSONC, Markdown, and YAML files run through dprint only; the generated pnpm
lockfile is excluded. The patterns do not overlap, so different tasks cannot edit
the same file concurrently. Tools receive staged filenames directly rather than
using the full-workspace lint and formatting scripts.

Successful fixes are staged automatically. lint-staged’s default backup, rollback,
and partial-staging protections remain enabled: unstaged changes to partially
staged files are hidden during checks and restored afterward; preserve these protections. A failing task
blocks the commit. After lint-staged succeeds, the hook runs `pnpm check:changes`
once at the repository root. It runs root, frontend, backend, and domain Fallow
audits in parallel with distinct gate markers. All use the `new-only` gate and automatically
resolve their comparison base from the upstream or default branch.
It checks the working tree, including restored unstaged and untracked changes,
so unfinished local work can block a commit. Error-severity findings and audit
runtime errors block the commit; warnings remain advisory.

Run `pnpm check:changes` to invoke the same audit manually. `prepare` remains
`husky`: the tracked hook defines the audit step, and installation does not run
Fallow’s hook installer. Keep `prepare` limited to Husky; do not install or rewrite Fallow hooks during
dependency installation. Builds and full typechecks remain separate checks.
`pnpm check:unused` and `pnpm check:health` remain the full-scope dead-code and
complexity checks.

## Continuous integration

`.github/workflows/ci.yml` runs on pull requests, merge groups, pushes to `main` and manual dispatch.
BDD runs nightly at 06:17 UTC on `main` and can also be dispatched manually on any branch.

| Workflow                       | Check name       | Role                                                                                      |
| ------------------------------ | ---------------- | ----------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`     | **CI / Quality** | Formatting, lint, types, frontend Vitest                                                  |
| `.github/workflows/ci.yml`     | **CI / Build**   | Package builds, backend HTTP tests and health smoke                                       |
| `.github/workflows/ci.yml`     | **CI / Fallow**  | Unused code, complexity, and new-finding audit                                            |
| `.github/workflows/ci.yml`     | **CI / Spec**    | Spelling and checks of the specifications                                                 |
| `.github/workflows/ci.yml`     | **CI result**    | The one required check: passes when every other job in the workflow passed or was skipped |
| `.github/workflows/ci-bdd.yml` | **CI / BDD**     | Nightly requirements BDD and production safeguard smoke                                   |

Shared install steps live in `.github/actions/setup-node-pnpm`.

On pull requests, the jobs detect changed paths with `dorny/paths-filter` and skip expensive
install/work when those paths are irrelevant. `CI / Quality`, `CI / Build` and `CI / Fallow`
still run and report success when their work is skipped. `CI / Spec` is skipped as a whole job
when its paths did not change. `CI result` counts both as passing and is the one required
status check. Merge groups, pushes to `main`
and `workflow_dispatch` always run the full work.

**CI / BDD** installs Chromium, builds the frontend, and executes
`pnpm exec cucumber-js --config cucumber.mjs` followed by `pnpm test:bdd:smoke`. After a
successful build, the smoke check still runs if requirements scenarios fail, unless the job
is cancelled. A failure in either suite fails the job. It runs nightly on `main` or on a manually
dispatched branch, without path filtering, and preserves runtime reports and failure diagnostics. There is no CI dry-run job.
See [BDD commands and evidence](features/README.md).

CI uses the pinned Node and pnpm versions, a frozen lockfile, and pnpm store caching.
`HUSKY=0` skips local hook installation; CI invokes the full checks directly and
never fixes files. Root formatting includes workflow YAML in `.github` and Markdown in `docs`.

Fallow compares PRs against their base commit, merge groups against the merge group's base commit, pushes against the previous commit,
and manual runs against `HEAD^`. When no previous commit exists, the full-repository
check still runs. Missing nonempty base references are errors. Audit warnings are
advisory; failures and runtime errors fail the job.

The `Main CI checks` repository ruleset must require the one check `CI result`
before merging into `main`. Before you push, the hooks in [Git hooks](#git-hooks) run
locally. The merge queue tests
each pull request on the latest `main`. BDD checks are not required for merging.
Organization rules continue to require pull requests and squash merges. The
repository allows GitHub auto-merge so Renovate can enqueue its own pull requests.

## Agent skills

Repository-owned skills live only in `.agents/skills`; each has a relative symlink in `.claude/skills` so
Claude Code can load it. Add the symlink when adding a repository-owned skill.

## Durable requirements

The [requirements register](docs/requirements/README.md) provides a single-requirement template, stable requirement IDs,
Git/PR approval and external-evidence conventions, and the repository-local `requirements-author` and `requirements-review`
skills.

Plans are made with the `pathable-engineering` plugin's planning flows, which read the [planning file](.agents/planning.md).

## Testing practices

Agents choose meaningful verification with the `review-evidence` skill and design
property-based tests with the `property-testing` skill, both from the `pathable-engineering`
plugin.

## End-to-end tests

Requirements BDD scenarios under [`tests/bdd/requirements/`](tests/bdd/requirements/) observe the
running application through HTTP and Chromium. Real Keycloak is provisioned and exercised by
`pnpm test:bdd` and the nightly [`CI / BDD`](.github/workflows/ci-bdd.yml) job.
Run `pnpm test:bdd:dry` to validate feature discovery, then follow the
[BDD commands guide](features/README.md) for provider and environment setup.

The `playwright` library drives Chromium inside Cucumber steps; it is not invoked
through a separate Playwright Test runner. BDD replaces the old `pnpm test:e2e`
command, which has been removed.
