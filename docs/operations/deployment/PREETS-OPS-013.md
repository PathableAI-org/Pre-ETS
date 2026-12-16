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
  whose amendment adds the adjacent release term; that compatibility between releases further apart than adjacent
  ones is not required; and a verification plan in which the two-release check of PREETS-SESSION-006, deploying
  forward and then rolling back, shows sessions and sign-ins continuing with no step in between, followed by a
  deployed-environment check once a deployment pipeline exists. The check is durable, with the same consumer as the
  amendment's check.
- Decision: Maintainer decisions on 2026-12-13, made for
  [#714](https://github.com/PathableAI-org/Pre-ETS/issues/714) while amending PREETS-SESSION-006, define adjacent
  releases and a rollback, and share the session store between the deployments of adjacent releases, side by side or
  one after the other. The glossary defines both terms.
- Decision: Maintainer decision on 2026-12-13, in review of this expectation, counts any step, whether a person runs
  it or the deployment runs it on its own, such as a pipeline job, a pre-deploy hook or a one-off job, and adds a
  workflow and policy check of the deployment pipeline configuration to the Verification Plan, showing that no step
  touches session state or sign-in transactions. Criteria 3 and 4 state that check's rule and its gate, as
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

## Verification Plan

Three checks:

- A running-application check in the local verification mode, for criteria 1 to 3, shared with the two-release check
  of PREETS-SESSION-006 and citing both IDs. Against one session store, it must show a deployment from a release to
  the next and then a rollback to the first, with sessions established and sign-ins begun before the deployment and
  before the rollback continuing after each, and no migration or other step run before, during or after the deployment
  and the rollback. PREETS-SESSION-006
  runs the two releases side by side; the forward-then-rollback order is added for this expectation and stays in the
  shared check whatever that requirement's plan becomes. It is durable: its consumer is every later change to how
  sessions or sign-in transactions are stored, because a change that needs a step shows only on the next deployment.
- A workflow and policy check of the deployment pipeline configuration, for criteria 3 and 4. It must show that no
  step of a deployment or a rollback between adjacent releases converts, copies, clears or rewrites the records of
  sessions or sign-in transactions, and that a pipeline change adding such a step is rejected. It is a durable
  deployment gate, as [PREETS-OPS-004](PREETS-OPS-004.md)'s are, whose consumer is every change to the deployment
  pipeline.
- A deployed-environment check of a real deployment and rollback, for criteria 1 to 3, with synthetic test users of
  a synthetic tenant, showing sessions and sign-ins in progress continuing with no migration or other step for
  sessions run before, during or after the deployment or the rollback.

The pipeline and deployed checks each run once a deployment pipeline exists. Limits: the local check covers only the
two releases it runs, and shows only that its own run needed no step; the pipeline check covers the configuration it
reads, not a step a person runs by hand. On a rollback to the release before the first release built to
PREETS-SESSION-006 AC6 to AC8, the part of a check that rests on AC8 may fail, the gap PREETS-SESSION-006's
Verification Plan accepts.

## Open questions

- Whether a deliberate step that ends every session as part of a deployment, such as a response to a security
  incident, is allowed. Criterion 3 forbids it on a deployment or rollback between adjacent releases, and no
  requirement asks for one.
