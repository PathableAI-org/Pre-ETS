# Backend workspace guidance

Follow the [coding conventions](../../docs/engineering/coding-conventions.md). Read the root [AGENTS.md](../../AGENTS.md) and
[Effect agent guidance](../../docs/engineering/effect-guidance.md) before Effect
work. Keep runtime execution and shutdown at the backend process host.

Own the planned stateless RESTful Effect v4 domain service: business rules,
domain authorization, durable domain persistence, Effect services, workflows, and
implementation Layers. Depend on Effect and `@effect/platform-node` as declared
in this workspace. Do not import Next.js, React, Redis session state, the
frontend workspace, or `@pathableai/pre-ets-frontend-services`.

Importing an entrypoint must not start a runtime until the process host
intentionally boots. Keep broker token verification independent of the frontend
session cookie path. Do not grow a parallel session store or treat frontend
validation as durability.

Plans must name public operations,
service requirements, typed outcomes, validation locations, and concrete
implementation/test paths.

## Session state and domain persistence

Pre-ETS keeps two persistences. Every workspace follows this line; the frontend
and frontend-services guidance link here rather than restate it.

- **Session state** is the frontend's temporary state: in-progress UI, form
  drafts and the authenticated user id, in Redis, reached only through the
  session cookie. It is never a source of truth for the business.
- **Domain persistence** is the backend's durable store of domain records, in
  Postgres. The backend alone writes domain data; the frontend writes a domain
  record only by calling the backend.
- The frontend owns tenant configuration. It is neither session state nor domain
  data.
- The frontend's and the backend's data share no tables.
- Postgres is never a session store.

State stays session state while it means something only to one browser session.
It becomes domain persistence, written through the backend, when any of these
holds:

- it needs a durable identity;
- another request, user or process must load it;
- authorization or lifecycle rules apply to it.

The session still supplies the context of that write, such as the tenant and the
authenticated user id; the backend persists the record, never the session. Once
the write succeeds, the domain record is the authority and any draft in the
session is leftover UI state.

A frontend cache of a domain record is not persistence. A later request loads the
record from the backend again, or accepts that it is gone.

## Checks

This workspace configures no Fallow boundary zones, so Fallow will not report an
import that breaks the ownership rules above; see
[Fallow during development](../../docs/engineering/fallow.md).

From the repository root, run:

- `pnpm --filter @pathableai/pre-ets-backend lint`
- `pnpm --filter @pathableai/pre-ets-backend typecheck`
- `pnpm --filter @pathableai/pre-ets-backend build`
- `pnpm --filter @pathableai/pre-ets-backend test`
