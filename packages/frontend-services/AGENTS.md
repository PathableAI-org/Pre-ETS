# Frontend services workspace guidance

Follow the root [coding rules](../../AGENTS.md#coding-rules), and read the root
[AGENTS.md](../../AGENTS.md) before Effect work.

Own the frontend process's Effect workflows: tenant configuration, OIDC orchestration,
temporary session state, process configuration, observability selection, and the shared
`ManagedRuntime`. The Next.js app starts that runtime from `instrumentation.ts` and
calls the exported handlers. This package may use `next/server`, `next/navigation`, and
`server-only` for those host adapters, including helpers that turn Effects into route
handlers and server actions. Import `next/server` and `next/navigation` without a
`.js` suffix. Next 16 has no package exports, and a `.js` specifier makes the Next
production build fail to load those modules. The workspace `tsconfig` maps those two
specifiers so NodeNext can typecheck them. Relative imports in this package still use
`.js`.

Do not add React UI, and do not import the Next.js app, React components, or
`@pathableai/react`. Do not own
durable domain persistence or business authorization; see
[session state and domain persistence](../backend/AGENTS.md#session-state-and-domain-persistence). Do not let the backend import
this package. Importing a module must not start the runtime; only
`startProductionRuntime` does, and only when the Next host calls it.

## Configuration

- Configuration is decoded once at startup. One `Config` recipe, `StartupConfig` in
  `src/config/`, describes every process setting, and `src/runtime.ts` parses it once;
  a failure stops the process before any infrastructure starts. Layer factories take
  the decoded values they need as plain arguments, such as
  `SessionService.layer(startup.session)`. No other module reads `Config` or
  `ConfigProvider`, and lint rejects such a read, except the startup proof of concept
  (`src/startup.ts`, which owns `src/startup/`): it reads them too until it replaces
  `src/config.ts`. Tests build services from plain settings objects; only the config
  and startup tests decode the environment.
- A file, request body or stored record is input, not configuration. Read it with the
  owning capability, such as `FileSystem.readFileString`, and decode it with Schema,
  such as `Schema.fromJsonString`. Do not wrap it in a `ConfigProvider` to reuse
  `Config` parsing.
- A configuration fallback never defaults a bad value. An absent setting may have a
  default; an unsupported value fails startup. Never use `Config.orElse` to turn a bad
  value into a default.

## Domain errors

This workspace defines domain errors, so the backend's
[domain-error rules](../backend/AGENTS.md#domain-errors) apply here: no transport
detail in a domain error, and sub-causes as a reason union.

## Modules

The root [module boundaries](../../AGENTS.md#module-boundaries) apply; for example,
`src/tenant.ts` owns `src/tenant/`.

Next host adapters live in `src/next.ts`, which owns `src/next/` (login, callback,
cookies, session and tenant reads, and the tenant-failure HTTP mapping). Only that
module imports `next/server` or `next/navigation`; services stay framework-free, and
lint enforces it. Process settings live in `src/config.ts`, which owns `src/config/`.

This workspace configures custom Fallow boundary zones (`entry`, `next`, `runtime`,
`poc`, `poc-config`, `services`, `config`, `shared`, `tests`, `tooling`) with `requireAllFiles`. The
temporary `poc` and `poc-config` zones hold the startup proof of concept, which only tests
may import, until it replaces `src/config.ts`. `poc-config` is its configuration modules,
which never import a service and which no service imports; `poc` is its pipeline, which
imports both. List
them with `pnpm --filter @pathableai/pre-ets-frontend-services exec fallow project boundaries`.
Run `pnpm --filter @pathableai/pre-ets-frontend-services exec fallow architecture --only-rules boundaries`
when adding a module. A new file must join a zone. Do not add a Bulletproof preset
here; the Next app owns Bulletproof feature folders.

From the repository root, run:

- `pnpm --filter @pathableai/pre-ets-frontend-services lint` (oxlint with the Effect diagnostics, through
  `effect-tsgo oxlint --type-aware`; plain `oxlint` cannot load this workspace's configuration)
- `pnpm --filter @pathableai/pre-ets-frontend-services typecheck`
- `pnpm --filter @pathableai/pre-ets-frontend-services test` (session scenarios need Redis at `REDIS_URL`,
  default `redis://127.0.0.1:6379`)
- `pnpm --filter @pathableai/pre-ets-frontend-services test:integration`
- `pnpm --filter @pathableai/pre-ets-frontend-services build`
