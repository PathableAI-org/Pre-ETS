---
id: PREETS-OPS-011
area: Health
serves:
  - PREETS-SESSION-006
---

# Report a container whose session store cannot answer as not ready

## Deprecation reason and replacements

Maintainer decision on 2026-12-27 retires this expectation. Its first criterion, about a container's start, is already
promised by [PREETS-OPS-006](../../deployment/PREETS-OPS-006.md), which fails the start and keeps the container from
taking traffic, and by [PREETS-OPS-010](../../diagnosis/PREETS-OPS-010.md), which lets an operator tell what made a start
fail. Its second and third criteria, about a running container, are withdrawn with no replacement: a container whose
session store cannot answer after its start goes on running, and answers requests as
[PREETS-SESSION-006](../../../requirements/session/PREETS-SESSION-006.md) says. The original content below is retained as
history.

## Description

An operator starting or running a container, and whatever routes traffic to it, rely on a container reporting that it
cannot serve while its session store cannot answer. A container whose session store cannot answer when it starts fails
that start and takes no traffic from it. An operator can tell that the session store is why, unless another service,
setting or part of telemetry also made that start fail; then the operator can tell at least one of the causes, the
session store included. While a container runs, whatever routes traffic can tell a container that cannot serve because
its session store cannot answer from one that is ready. Once the session store answers again, a running container whose
session store could not answer is ready again without a restart. An answer that cannot be read counts as no answer.

## Rationale

Every request in a session depends on the session store, and while it cannot answer, a container answers protected
requests and logouts with an error under [PREETS-SESSION-006](../../../requirements/session/PREETS-SESSION-006.md). A
container that takes traffic in that state fails every such request it is sent, though another container whose
store can answer might have served it. Whatever routes traffic can send requests to a container whose store can still
answer only if it can tell the two apart. A container that stays not ready after the session store recovers turns
a short store outage into one that lasts until someone restarts it.

[PREETS-OPS-010](../../diagnosis/PREETS-OPS-010.md) lets an operator tell from the process's own output which service
made a start fail; this expectation adds that a start with no session store fails, so that container takes no
traffic from it. [PREETS-OPS-008](../../diagnosis/PREETS-OPS-008.md) lets an operator tell, for each failed request, that the
session store did not answer; this expectation adds what a running container reports before requests are sent to it,
and leaves that diagnostic as it is.

## Sources

- Decision: Maintainer decisions on 2026-12-12, made while planning
  [spec #743](https://github.com/PathableAI-org/Pre-ETS/issues/743) by interview. The maintainer accepted a Health
  expectation serving PREETS-SESSION-006 with three rules: at start, a frontend that cannot reach its session store
  never takes traffic, and an operator can tell that this is why; while running, whatever routes traffic can tell a
  frontend that cannot serve because its session store is unreachable from one that is ready; and once the session
  store answers again, the frontend is ready again without a restart. The maintainer also accepted a one-off
  verification plan in the local verification mode with three stages, limited to not showing how a deployed
  environment's traffic routing reads readiness, and that implementing the expectation is later work.
- Decision: Maintainer decisions on 2026-12-13, made while delivering this expectation for
  [#716](https://github.com/PathableAI-org/Pre-ETS/issues/716), in answer to its operations review. A container whose
  session store cannot answer at start fails its start, as PREETS-OPS-010 treats it, and the rule that it is ready
  again without a restart applies to a running container. What clients receive when no container can reach the
  session store, and whether users' requests are served again after an outage with no operator action, are left to
  requirement work and recorded below as an open question.
- Decision: Maintainer decision on 2026-12-27. When another service, setting or part of telemetry also made the start
  fail, telling the operator one of them is enough, as PREETS-OPS-010 says of every failed start.
- [PREETS-SESSION-006](../../../requirements/session/PREETS-SESSION-006.md), whose AC4 answers a protected request or a
  logout with HTTP 500 while the session store cannot answer for its session. Its Description leaves how a request is
  answered once the storage answers again outside AC4 and AC5.

## Acceptance criteria

1. A container whose session store cannot answer when it starts fails that start and takes no traffic from it. An
   operator can tell that the session store is why, unless another service, setting or part of telemetry also made that
   start fail, in which case the operator can tell at least one of the causes, the session store included.
2. While a container runs, whatever routes traffic can tell a container that cannot serve because its session store
   cannot answer from one that is ready.
3. Once the session store answers again, a running container whose session store could not answer is ready
   again without a restart.

## Verification Plan

Check in the local verification mode, in three stages: a container started with its session store stopped; a second
container started with its session store running, after which the store is stopped; and the store started again while
that second container runs. It shows that the first container fails its start, takes no traffic and that an operator
can tell the session store is why; that while the store is stopped, what the second container reports to whatever
routes traffic tells it apart from a ready container; and that once the store is started again the second container
reports ready, with no restart. The check is one-off, with its result recorded in the pull request that delivers it.
Limits: it does not show how a deployed environment's traffic routing reads readiness; a session store that times out,
or whose answer cannot be read, is not staged apart from one that is stopped; a start that also fails for another cause
is not staged; and it is not a durable test suite.

## Open questions

- What clients receive when no container can reach the session store, and so none is ready: the HTTP 500 of
  PREETS-SESSION-006 AC4, or what whatever routes traffic answers when no container is ready. Requirement work, tracked
  in [#773](https://github.com/PathableAI-org/Pre-ETS/issues/773).
- Whether a requirement says that users' requests are served again once the session store answers, with no operator
  action. PREETS-SESSION-006 leaves recovery out; tracked in the same issue.
