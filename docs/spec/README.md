# Technical specification

This folder holds the technical specification of Pre-ETS, written in [Quint](https://quint-lang.org). It describes how
the system should behave: its states, the steps that change them and the properties that must always hold.

## How it differs from requirements

[`docs/requirements`](../requirements/README.md) holds external requirements: business requirements, regulatory
requirements and product definitions. They say what a user, API client, operator or auditor can expect.

This folder holds the system's technical behavior: the design that satisfies those requirements. A requirement says
_what_ must be true; a model here says _how_ the system's behavior makes it true, without fixing the code that
implements it. Requirements never link here; a model cites the requirements it satisfies.

## Desired state, not current state

Like a requirement, a model describes the system we intend to build, not the one that exists today. A model may cover
behavior that no code implements yet, and the code is not evidence that a model is right.

## Quint as a planning tool

We use Quint to plan, not to verify or test the implementation. Writing a model forces a plan to be precise, and the
tools check the plan itself:

- a model that does not typecheck describes a plan that does not hang together;
- an invariant that a run or a check breaks shows a case the plan has not handled.

Either result means we have not thought the plan through yet. We fix the plan, and the model with it, before anyone
writes code from it. We believe that checking the plan this way makes planning clearer, apart from any implementation
detail.

## What is here

- [`server.qnt`](server.qnt): how a server node coordinates one request at its highest level: verify the session,
  match a route, send the response. It composes `session.qnt` for session verification; tenant and route details
  belong to later models.
- [`session.qnt`](session.qnt): how a server node verifies a request's session, the step behind `verifySession`: read
  the session id from the request, look it up in the session cache with one atomic read, and answer `SessionAvailable`
  for a live session or `NoSession` for a missing or expired one. It consumes `cache.qnt` as a nested instance, so
  sessions expire on the cache's clock, and it consumes `configuration.qnt` for the idle timeout of a new session.
- [`cache.qnt`](cache.qnt): the cache as the components that use it see it: records that expire, and operations
  (`read`, `createIfAbsent`, `touch`, `delete`) that are each one atomic step. Redis is an implementation detail;
  `session.qnt` consumes it.
- [`configuration.qnt`](configuration.qnt): the tenant configuration that governs sessions, as a source of current
  values that other components read: for now the tenant's effective idle timeout, which an operator can change.
  `session.qnt` consumes it.
- [`multi-tenancy/`](multi-tenancy/README.md): the protocols that keep tenants apart, grouped by theme.
  [`tenantResolution.qnt`](multi-tenancy/tenantResolution.qnt) resolves a request's tenant by dispatching on the
  resolution mode: to [`staticTenantResolution.qnt`](multi-tenancy/staticTenantResolution.qnt) in static mode, and to
  [`hostTenantResolution.qnt`](multi-tenancy/hostTenantResolution.qnt) in host mode.
  [`tenantResolutionHostMode.qnt`](multi-tenancy/tenantResolutionHostMode.qnt) runs it in host mode.
  [`tenant.qnt`](multi-tenancy/tenant.qnt) holds the tenant types: the tenant alias and the resolution result.
- [`request.qnt`](request.qnt): the request types, the request's identity and its host, which a request-handling
  component reads. A type-only library, not specific to tenancy.
- [`systemConfiguration.qnt`](systemConfiguration.qnt): the types of the system configuration, the process-level
  settings a deployment starts with and keeps: for now the resolution mode, static or host. Protocols read it as data.
  It is not the tenant configuration of `configuration.qnt`. `multi-tenancy/tenantResolution.qnt` reads it.

## Working with the models

Check every model, as CI does on a pull request that changes this folder, from the repository root:

```sh
pnpm --filter @pathableai/pre-ets-spec check
```

[`scripts/check.ts`](scripts/check.ts) is the whole of it. Models may sit in folders at any depth. On each model file
it runs these Quint commands, by what the file declares, and shows their output unchanged:

| Command                                    | Runs on                                       | Fails when                                            |
| ------------------------------------------ | --------------------------------------------- | ----------------------------------------------------- |
| `quint typecheck`                          | every file                                    | the model does not typecheck                          |
| `quint run`                                | files with `init`, `step` and no free `const` | a random trace breaks an invariant                    |
| `quint run --observation`, per observation | files with `init`, `step` and no free `const` | no trace reaches the observation                      |
| `quint test`                               | files that declare a `run ...Test`            | a test fails                                          |
| `quint verify --backend tlc`               | files with `init`, `step` and no free `const` | any reachable state breaks an invariant               |
| `quint verify`                             | files with `init`, `step` and no free `const` | a state within 10 steps has no next step (a deadlock) |

It then checks that every invariant and observation cites a requirement or is tagged `technical`. It needs JDK 21 or
later for the two `verify` commands.

Run one Quint command through the workspace, at the version it pins (see the
[`quint-planning`](../../.agents/skills/quint-planning/SKILL.md#tooling) skill):

```sh
pnpm --filter @pathableai/pre-ets-spec exec quint typecheck server.qnt
pnpm --filter @pathableai/pre-ets-spec exec quint run server.qnt
pnpm --filter @pathableai/pre-ets-spec exec quint run server.qnt --observation routeResponseSent
```

`run` fails when an invariant breaks, but it only reports an observation that no trace reaches. With
`--observation`, `run` fails when no trace reaches the named observation, and stops at the first trace that does, so
run it apart from the invariant check.

TLC does not look for deadlocks when Quint starts it, and `run` ends a trace at a state with no next step without
failing. Only `quint verify` on its default backend, Apalache, reports one. So end each model in an explicit stutter
action, such as `finished` in `server.qnt`: otherwise its last state counts as a deadlock.

The `quint-planning` skill owns the conventions for writing and reviewing models: layout, traceability, names and
roles. [`AGENTS.md`](AGENTS.md) points agents to it.
