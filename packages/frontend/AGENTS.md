<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Frontend workspace guidance

Read the root [AGENTS.md](../../AGENTS.md) and the [coding conventions](../../docs/engineering/coding-conventions.md) before changing this workspace.

## Effect

This workspace is the Next.js App Router application. It is not an Effect workspace.
Do not import `effect` or `@effect/*`. Do not add Effect workflows, services, or the
Effect language-service plugin here.

Tenant configuration, OIDC orchestration, temporary session state, and the shared
runtime live in [`frontend-services`](../frontend-services/AGENTS.md). Pages, layouts,
and React call that package. `src/instrumentation.ts` decides when the process boots
and then calls `startProductionRuntime`. Route files keep segment config and inject
presentation factories; they do not compose Effects.

Own presentation and the Next.js host. Do not move durable domain persistence or
business authorization into Redis, cookies, or this process; those belong in the
backend. Do not put services back in `src/lib`. That directory is absent.

Feature UI belongs under `src/features/<feature>/` with a public entry such as
`src/features/onsite.ts`. That entry owns the private files under
`src/features/onsite/`. App routes and tests import that entry. Only that parent
imports its children for external use. Internal sibling imports inside the
feature remain as they already were. Do not put feature UI in `src/components`.
That directory is absent because nothing is shared UI yet. The Bulletproof
`shared` zone stays configured for later shared UI. `src/server` stays absent
until a server module has a real caller that cannot live in `src/app`.

Before creating or editing UI that uses `@pathableai/react`, read the installed package's
`agent-guidance/pathable-react/SKILL.md`, then only the linked reference relevant to the task. The rule
comes from [Principle IV](../../.specify/memory/constitution.md#iv-accessible-server-rendered-ui).

## Fallow boundaries

This workspace uses Fallow's Bulletproof preset. Read
[Fallow during development](../../docs/engineering/fallow.md) before adding
modules, imports, or source layout. Inspect the files you will change:

```sh
pnpm --filter @pathableai/pre-ets-frontend exec fallow guard src/features/onsite/visit-state.ts
```

Follow the zone and allowed directions that command reports. The zone table and
unmatched exemptions are in
[Frontend Bulletproof zones](../../docs/engineering/fallow.md#frontend-bulletproof-zones).
The [module boundaries](../../docs/engineering/coding-conventions.md#module-boundaries) still apply where
Bulletproof allows an import; handle a preset mismatch as
[Recursive modules](../../docs/engineering/fallow.md#recursive-modules) describes.

From the repository root, run:

- `pnpm --filter @pathableai/pre-ets-frontend lint`
- `pnpm --filter @pathableai/pre-ets-frontend typecheck`
- `pnpm --filter @pathableai/pre-ets-frontend test:unit`
- `pnpm --filter @pathableai/pre-ets-frontend build`
