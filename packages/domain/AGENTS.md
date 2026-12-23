# Domain workspace guidance

Follow the root [coding rules](../../AGENTS.md#coding-rules). Read the root [AGENTS.md](../../AGENTS.md),
the local Effect source in [Effect developer setup](../../README.md#effect-developer-setup), and the
`review-evidence` skill before changing schemas.
Verify Effect APIs against this workspace's installed declarations.

Own reusable, host-independent domain schemas for frontend and backend consumers.
Do not import the frontend, frontend-services, or backend workspaces, Next.js, Node
HTTP, session state, or database adapters. A schema describes the record shape;
authentication, data sources, and persistence are separate delivery boundaries.

Use Vitest with `TestSchema` from `effect/testing` for meaningful schema
behavior. These plain async tests do not need `@effect/vitest` or test Layers.

This workspace configures no Fallow boundary zones, so Fallow will not report an
import of an application workspace or a break of the root
[module boundaries](../../AGENTS.md#module-boundaries).

From the repository root, run:

- `pnpm --filter @pathableai/pre-ets-domain test`
- `pnpm --filter @pathableai/pre-ets-domain lint` (oxlint with the Effect diagnostics, through
  `effect-tsgo oxlint --type-aware`; plain `oxlint` cannot load this workspace's configuration)
- `pnpm --filter @pathableai/pre-ets-domain typecheck`
- `pnpm --filter @pathableai/pre-ets-domain build`
