# Effect guidance

This guide is for people. Agents follow the [coding rules](../../AGENTS.md#coding-rules) in the root agent guidance,
the local Effect source that the README's [Effect developer setup](../../README.md#effect-developer-setup) points to,
and each Effect workspace's `AGENTS.md`. The lint rules and the `@effect/tsgo` settings carry their reasons in
comments beside them. When this guide and those disagree, they win.

## Why Effect

[Effect](https://effect.website/) is a TypeScript library for writing programs whose type says what they can do: the
value they produce, the failures a caller must handle, and the services they need to run. Pre-ETS uses it in
frontend-services, the backend and the shared domain package. The Next.js app is not an Effect workspace: it keeps
React and Next's own APIs, and calls frontend-services for anything effectful.

The reasons are the ones that matter most in a codebase written mostly by agents and checked by people:

- **Failures are part of the contract.** An expected failure, such as a tenant that does not exist, is a typed error a
  caller has to handle or pass on, not an exception discovered in production. Unexpected defects stay separate, so a
  bug is not mistaken for a business outcome.
- **Dependencies are visible.** An operation that needs Redis or the clock says so in its type, and a Layer provides
  it. A test supplies a different Layer instead of patching modules, and nothing reaches a real service by accident.
- **Resources are released.** A resource acquired in a scope is released on success, failure and interruption, so a
  connection or a background process does not outlive the work that needed it.
- **Operations are traced.** Named operations become spans, which is how the verifier observes a running head through the
  [verification harness](../../.agents/verification-harness.md).
- **Reviewers can check the shape.** Typed errors, explicit services and Schemas at trust boundaries give the
  reviewers and the type checker something concrete to hold the code against.

### Why agents read the local Effect source

Pre-ETS uses Effect v4, which differs widely from the v3 examples that dominate published code and most model training
data. An agent writing from memory produces plausible v3 code that does not compile, or worse, compiles against an API
that means something else. So agents read a local checkout of the Effect v4 source and its AI-oriented examples, and
check every API against the declarations the workspace actually installed, which win when the two differ. The README's
[Effect developer setup](../../README.md#effect-developer-setup) says where that source lives and how to choose it. The
library's own guidance covers its idioms; the repository writes down only what is specific to Pre-ETS.

## Design modules from the consumer inward

A module starts from what its consumer needs: the capability it offers, and the outcomes, successful and failed, that
the consumer must tell apart. The implementation comes after. Starting from the inside tends to expose every internal
failure as a public error case and every helper as public surface; starting from the consumer keeps the contract to
what a caller can act on, and lets the implementation change underneath it.

This does not mean a service for every file, or Effect for every function. Most of a module is small pure functions;
an operation returns an Effect when it needs a capability, can fail in a way the caller must handle, does asynchronous
or stateful work, or composes with other Effects. The [module boundaries](coding-conventions.md#module-boundaries)
apply here as everywhere, and the [module boundaries rule](../../AGENTS.md#module-boundaries) states them.

The same order shapes the evidence. A consumer need leads to a public capability, its success and error scenarios,
tests against the public interface, properties where they add evidence, and only then the implementation and its
framework integration. [Testing as evidence](testing/README.md#why-tests-start-at-the-public-service) explains scenario tests, and
the `property-testing` skill of the `pathable-engineering` plugin explains when a property is worth writing.

### Solve the domain the application owns

Designing from the consumer also bounds the problem. Tenant resolution, for example, needs to map the application's
own host names to tenants; it does not need a general host-name or public-suffix parser, and building one adds edge
cases nobody asked for and code nobody can check against a requirement. The [tenant resolution
spec](../spec/tenant_resolution/README.md) holds the actual contract.

## Configuration is decoded once at startup

Process settings, such as the telemetry collector's address or the sign-in callback origins, are known before anything starts.
They are not data flowing through an operation, and they are not a capability like Redis. Pre-ETS reads them in one
place at startup, decodes them once, and passes the decoded values to the code that needs them.

If any module could read configuration itself, each would decode the environment again, each would carry a
configuration error in its failure type, and every test would need a configuration provider to build it. Under that
pressure an agent may also cast the error away or quietly fall back to a default. Decoding once means a bad setting
stops the process before any infrastructure starts, with a message that says which setting is wrong, and tests build
services from plain settings objects. A file, request body or stored record is input rather than configuration, so it
is read and decoded where it is used, and its failures say which step failed.

The [frontend-services guidance](../../packages/frontend-services/AGENTS.md#configuration) states the rules, and its
[oxlint configuration](../../packages/frontend-services/oxlint.config.ts) rejects a configuration read outside startup, with the reason beside the rule.

## Errors carry domain facts

A domain error says what went wrong in the domain's terms: the tenant was not found, the session has ended. It does not
carry an HTTP status, a redirect or a response shape. The host adapter maps each error to its outcome in one place.
That keeps the service usable from any host and keeps the HTTP contract in one file a reviewer can read. When one
error has several causes a caller must tell apart, they are a union of tagged reasons, so a caller matches on
structure rather than unwrapping an untyped wrapper. The backend's [domain-error
rules](../../packages/backend/AGENTS.md#domain-errors) state both, and the frontend-services guidance links to them.

### Why the error conventions are lint rules

Most of Pre-ETS's Effect conventions are enforced by oxlint, because a rule a tool checks does not depend on an agent
remembering it. The reasons sit in comments beside each rule in the root [`oxlint.config.ts`](../../oxlint.config.ts),
[`lint/selectors.ts`](../../lint/selectors.ts) and [`lint/effect-conventions.js`](../../lint/effect-conventions.js). In
short:

- Error and service identifiers are the bare class name, so a package rename cannot leave stale prefixes, and a
  `catchTag` reads the same as the class.
- Errors are told apart by their tag, never by `instanceof`. Next.js can evaluate a module once per chunk, which can
  leave two copies of one class in a process, and `instanceof` then gives the wrong answer.
- Failures are classified by structure, never by message text, which is written for people and changes without notice.
- A local name never shadows a JavaScript global. Effect exports modules named `String`, `Number` and others, and a
  shadowing import silently changes what the global means in that file.
- Inside Effect code, decoding stays typed. A synchronous decoder throws, and wrapping it turns a typed decoding error
  into an unknown one.

### Why Effect diagnostics are a lint gate

`@effect/tsgo` reports Effect-specific mistakes, such as running an Effect inside another or reading the
system clock inside Effect code. It reports them only in an editor; the plain TypeScript compiler never loads it.
Before Pre-ETS added a lint step that runs those diagnostics, agents never saw them, and the patterns they flag built
up unnoticed. The Effect workspaces' oxlint run, started through `effect-tsgo oxlint --type-aware`, now reports them,
so a diagnostic fails `pnpm lint` and the build like any lint error. A few rules stay off because they report nothing
in the installed Effect version, or because their advice is wrong for Pre-ETS;
[`lint/effect-diagnostics.ts`](../../lint/effect-diagnostics.ts) sets every rule with its reasons, and the Effect
workspaces' `tsconfig.json` plugin entries repeat the settings for editors.

## Keep framework execution at the host boundary

Next.js route handlers, server actions and pages call helpers that frontend-services exports. Those helpers run
Effects through the one shared runtime and hand Next a concrete result. Below that edge, modules return Effects and
know nothing about Next. The runtime starts and stops with the Next host, and the backend owns its own process and
runtime, so importing a library module never starts anything.

Keeping the framework at the edge means application behavior can be tested without rendering React or starting
Next, and an upgrade of Next touches one adapter layer rather than the services. The
[frontend-services guidance](../../packages/frontend-services/AGENTS.md) and the
[frontend guidance](../../packages/frontend/AGENTS.md) own which package may import what, and lint enforces the Next
adapter boundary.
