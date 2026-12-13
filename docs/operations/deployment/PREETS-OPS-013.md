---
id: PREETS-OPS-013
area: Deployment
serves:
  - PREETS-SESSION-006
---

# Deploy or roll back between adjacent releases with no step for sessions

## Description

A team shipping a change relies on deploying a newer release forward, or rolling back to the release it replaced, with no migration
or other operator step for sessions and sign-ins in progress to continue. The deployment or rollback is the whole of
what the team does: no step before it, between the two releases or after it converts, copies, clears or otherwise
prepares session state or sign-in transactions. Adjacent release and rollback have the meanings the glossary gives
them, as [PREETS-SESSION-006](../../requirements/session/PREETS-SESSION-006.md) uses them.

## Rationale

PREETS-SESSION-006 promises the people signed in that a deployment or rollback between adjacent releases does not
sign them out or break a sign-in in progress. If keeping that promise needed an operator step, a forgotten, failed or
late step would sign everyone out, and a rollback, often made under pressure, would need a reverse step that may not
exist. The team must be able to ship and roll back with sessions as they are. [PREETS-OPS-006](PREETS-OPS-006.md)
lets the new deployment start alongside the one it replaces; this expectation adds that neither direction between
adjacent releases needs a step for sessions, and leaves that rule as it is.

## Sources

- Decision: Maintainer decisions on 2026-12-12, made while planning
  [spec #743](https://github.com/PathableAI-org/Pre-ETS/issues/743) by interview. The maintainer accepted that
  deploying the next release or rolling back to the previous one needs no migration or other operator step for
  sessions and sign-ins in progress to continue; that this is a Deployment expectation serving PREETS-SESSION-006,
  whose amendment adds the adjacent release term; that compatibility between releases further apart than adjacent
  ones is not required; and a verification plan in which the two-release check of PREETS-SESSION-006, deploying
  forward and then rolling back, shows sessions and sign-ins continuing with no step in between, followed by a
  deployed-environment check once a deployment pipeline exists. The check is durable, with the same consumer as the
  amendment's check.
- Decision: Maintainer decisions on 2026-12-13, recorded with PREETS-SESSION-006 for
  [#714](https://github.com/PathableAI-org/Pre-ETS/issues/714), define adjacent releases and a rollback, and share the
  session store between the deployments of adjacent releases, side by side or one after the other.

## Acceptance criteria

1. Deploying a newer release forward to replace the release it is adjacent to needs no migration or other operator step, before,
   during or after the deployment, for the sessions and sign-ins in progress on the replaced release to continue as
   PREETS-SESSION-006 says.
2. A rollback needs no migration or other operator step, before, during or after the rollback, for the sessions and
   sign-ins in progress on the release rolled back from to continue as PREETS-SESSION-006 says.

## Verification Plan

A running-application check in the local verification mode, shared with the two-release check of PREETS-SESSION-006
and citing both IDs, must show, against one session store, a deployment from a release to the next and then a rollback
to the first, with sessions established and sign-ins begun before the deployment and before the rollback continuing
after each, and no migration or other step run between the releases. It is durable: its consumer is every later change to how
sessions or sign-in transactions are stored, because a change that needs a step shows only on the next deployment. A
deployed-environment check of a real deployment and rollback, with synthetic test users of a synthetic tenant, follows
once a deployment pipeline exists; until then it is a gap. Limits: the local check covers only the two releases it
runs, and shows no more than that its own run needed no step; the step a deployed environment might add is shown only
by the deployed check. On a rollback to the release before the first release built to PREETS-SESSION-006 AC6 to AC8,
the part of the check that rests on AC8 may fail, the gap PREETS-SESSION-006 accepts (decision 2026-12-13).
