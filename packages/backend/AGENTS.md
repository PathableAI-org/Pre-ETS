# Backend workspace guidance

Follow the root [coding rules](../../AGENTS.md#coding-rules), and read the root
[AGENTS.md](../../AGENTS.md) before Effect work. Keep runtime execution and shutdown
at the backend process host.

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

- **Session state** is the frontend's temporary record of a signed-in session,
  such as the user's identity, the tenant and the idle deadline, in Redis,
  reached only through the session cookie. It is never a source of truth for
  the business.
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

A frontend cache of a domain record is not persistence. A later request loads the
record from the backend again, or accepts that it is gone.

## Domain errors

The frontend-services guidance links here rather than restate these rules, which
lint cannot check.

- A domain error carries domain facts, not transport. Do not put an HTTP status, a
  redirect or a response shape on a service error. The host adapter maps the tag to
  its outcome in one place, as frontend-services does with `tenantFailureStatus`.
- When callers need one outer error with several distinguishable causes, model the
  cause as a `reason: Schema.Union([...])` of tagged errors, following the local
  Effect example `01_effect/04_errors/20_reason-errors.ts`. Do not use an untagged
  `Data.Error` wrapper.

## Checks

This workspace configures no Fallow boundary zones, so Fallow will not report an
import that breaks the ownership rules above or the root
[module boundaries](../../AGENTS.md#module-boundaries).

From the repository root, run:

- `pnpm --filter @pathableai/pre-ets-backend lint` (oxlint with the Effect diagnostics, through
  `effect-tsgo oxlint --type-aware`; plain `oxlint` cannot load this workspace's configuration)
- `pnpm --filter @pathableai/pre-ets-backend typecheck`
- `pnpm --filter @pathableai/pre-ets-backend build`
- `pnpm --filter @pathableai/pre-ets-backend test`
