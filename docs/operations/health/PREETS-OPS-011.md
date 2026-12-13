---
id: PREETS-OPS-011
area: Health
serves:
  - PREETS-SESSION-006
---

# Report a frontend whose session store is unreachable as not ready

## Description

An operator starting or running a frontend, and whatever routes traffic to it, rely on the frontend's readiness
following whether it can reach its session store. A frontend that cannot reach its session store when it starts never
takes traffic, and an operator can tell that this is why. While a frontend runs, whatever routes traffic can tell a
frontend that cannot serve because its session store is unreachable from one that is ready. Once the session store
answers again, a frontend that lost it while running is ready again without a restart.

## Rationale

Every request in a session depends on the session store, and while it cannot answer, the frontend answers protected
requests and logouts with an error under [PREETS-SESSION-006](../../requirements/session/PREETS-SESSION-006.md). A
frontend that takes traffic in that state fails every such request it is sent, though another frontend that can reach
the store might have served it. Whatever routes traffic can send requests elsewhere only if it can tell that frontend
apart from a ready one. At start, an operator who sees a frontend take no traffic needs to know that the session store
is the cause, to look there rather than at the frontend. A frontend that stays not ready after the session store
recovers turns a short store outage into one that lasts until someone restarts it. [PREETS-OPS-008](../diagnosis/PREETS-OPS-008.md)
lets an operator tell, for each failed request, that the session store did not answer; this expectation adds what the
frontend as a whole reports before requests are sent to it, and leaves that diagnostic as it is.

## Sources

- Decision: Maintainer decisions on 2026-12-12, made while planning
  [spec #743](https://github.com/PathableAI-org/Pre-ETS/issues/743) by interview. The maintainer accepted a Health
  expectation serving PREETS-SESSION-006 with three rules: at start, a frontend that cannot reach its session store
  never takes traffic, and an operator can tell that this is why; while running, whatever routes traffic can tell a
  frontend that cannot serve because its session store is unreachable from one that is ready; and once the session
  store answers again, the frontend is ready again without a restart. The maintainer also accepted a one-off
  verification plan in the local verification mode with three stages, limited to not showing how a deployed
  environment's traffic routing reads readiness, and that implementing the expectation is later work.
- [PREETS-SESSION-006](../../requirements/session/PREETS-SESSION-006.md), whose AC4 answers a protected request or a
  logout with HTTP 500 while the session store cannot answer for its session. Its Sources leave recovery once the
  storage answers again outside that decision.

## Acceptance criteria

1. A frontend that cannot reach its session store when it starts never takes traffic, and an operator can tell that
   the session store being unreachable is why.
2. While a frontend runs, whatever routes traffic can tell which one of the following holds for it: it is ready, or
   it cannot serve because its session store is unreachable.
3. Once the session store answers again, a frontend that could not reach it while running is ready again without a
   restart.

## Verification Plan

Check in the local verification mode, in three stages: the session store down when the frontend starts, the session
store stopped while the frontend runs, and the session store started again. It shows that the frontend that started
without its session store takes no traffic and that an operator can tell the session store is why; that while the
store is stopped, what the frontend reports to whatever routes traffic tells it apart from a ready frontend; and that
once the store is started again the frontend reports ready, with no restart. The check is one-off, with its result
recorded in the pull request that delivers it. Limits: it does not show how a deployed environment's traffic routing
reads readiness, and it is not a durable test suite.
