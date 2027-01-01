---
id: PREETS-OPS-013
area: Deployment
serves:
  - PREETS-SESSION-006
---

# Deploy or roll back between adjacent releases with no step for sessions

## Description

A team shipping a change relies on deploying a newer release to replace the release deployed in an environment, or
rolling back to the release it replaced, with no migration or other step for sessions and sign-ins in progress to
continue. As far as sessions and sign-in transactions are concerned, replacing one release's containers with the
other's is the whole of the deployment or rollback: no step before it, between the two releases or after it converts,
copies, clears or rewrites the records of sessions or sign-in transactions, whether a person runs it or the deployment
runs it on its own, and a change to the deployment pipeline that would add one is rejected. Adjacent release and
rollback have the meanings the glossary gives them, as
[PREETS-SESSION-006](../../requirements/session/PREETS-SESSION-006.md) uses them.

## Rationale

PREETS-SESSION-006 promises the people signed in that a deployment or rollback between adjacent releases does not
sign them out or break a sign-in in progress. If keeping that promise needed a step, a forgotten, failed or late step
would sign everyone out, and a rollback, often made under pressure, would need a reverse step that may not exist. That
holds as much for a step the deployment runs on its own as for one a person runs. The team must be able to ship and
roll back with sessions as they are. [PREETS-OPS-006](PREETS-OPS-006.md) lets the new deployment start alongside the
one it replaces; this expectation adds that neither direction between adjacent releases needs or has a step for
sessions, and leaves that rule as it is. It leaves every other deployment step, such as the gates of
[PREETS-OPS-004](PREETS-OPS-004.md) and [PREETS-OPS-009](PREETS-OPS-009.md), as it is.

## Sources

- Decision: Maintainer decisions on 2026-12-12, made while planning
  [spec #743](https://github.com/PathableAI-org/Pre-ETS/issues/743) by interview. The maintainer accepted that
  deploying the next release or rolling back to the previous one needs no migration or other operator step for
  sessions and sign-ins in progress to continue; that this is a Deployment expectation serving PREETS-SESSION-006,
  whose amendment adds the adjacent release term; and that compatibility between releases further apart than adjacent
  ones is not required.
- Decision: Maintainer decisions on 2026-12-13, made for
  [#714](https://github.com/PathableAI-org/Pre-ETS/issues/714) while amending PREETS-SESSION-006, define adjacent
  releases and a rollback, and share the session store between the deployments of adjacent releases, side by side or
  one after the other. The glossary defines both terms.
- Decision: Maintainer decision on 2026-12-13, in review of this expectation, counts any step, whether a person runs
  it or the deployment runs it on its own, such as a pipeline job, a pre-deploy hook or a one-off job. Criteria 3
  and 4 state the rule that no step touches session state or sign-in transactions, and its gate, as
  [PREETS-OPS-009](PREETS-OPS-009.md) states its gates.

## Acceptance criteria

1. Deploying a newer release to replace the release deployed in an environment needs no migration or other step,
   before, during or after the deployment, whether a person or the deployment runs it, for the sessions and sign-ins in
   progress on the replaced release to continue as PREETS-SESSION-006 says.
2. A rollback needs no migration or other step, before, during or after the rollback, whether a person or the
   deployment runs it, for the sessions and sign-ins in progress on the release rolled back from to continue as
   PREETS-SESSION-006 says.
3. No step of a deployment or a rollback between adjacent releases, whether a person or the deployment runs it,
   converts, copies, clears or rewrites the records of sessions or sign-in transactions. A step that only reads the
   session store, such as a check that it answers, is not such a step.
4. A change to the deployment pipeline that would add a step criterion 3 forbids is rejected before it takes effect.

## Open questions

- Whether a deliberate step that ends every session as part of a deployment, such as a response to a security
  incident, is allowed. Criterion 3 forbids it on a deployment or rollback between adjacent releases, and no
  requirement asks for one.
