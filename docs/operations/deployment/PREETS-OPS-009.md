---
id: PREETS-OPS-009
area: Deployment
serves:
  - PREETS-TENANT-003
  - PREETS-SESSION-002
---

# Deliver the client's host through every production ingress

## Description

A team applying a change to production infrastructure relies on every production ingress delivering to the
application the request host the client sent, port included: with the client's port when the client sent one and with
no port when the client sent none. This one rule serves both tenant selection and the sign-in callback-origin check.
Before the change is applied, a policy check of the planned infrastructure rejects any production ingress that would
not deliver the client's host, port included. After the change is applied, the deployment succeeds only when a check against every
deployed production ingress shows the client's host delivered to the application.

## Rationale

Tenant selection in host mode follows the request host, and the sign-in callback-origin check compares the request
host, port included, with the tenant's origin. An ingress that rewrites the host can send requests to the wrong tenant
or to none, and one that adds, drops or changes the port can make sign-in callbacks fail. The application cannot
detect the rewrite, because it sees only the host it is given, so the team must not learn of it from a production
request. A policy check of the plan and a check of the deployed ingress catch different failures: a plan can be
correct and its deployment wrong, and a deployed check covers only the hosts it probes.
[PREETS-OPS-004](PREETS-OPS-004.md) gates the same ingress on test-seam blocking; this expectation adds what the
ingress must keep, the client's host, and leaves that gate as it is.

## Sources

- Decision: Maintainer decisions on 2026-12-12, made while planning
  [spec #743](https://github.com/PathableAI-org/Pre-ETS/issues/743) by interview. The maintainer accepted that every
  production ingress delivers the host the client sent, port included; that this one rule serves both tenant
  selection under PREETS-TENANT-003 and the sign-in callback-origin check under PREETS-SESSION-002; and that the request
  scheme at ingress and how the application reads the request host are outside it.
- Decision: Maintainer decision on 2026-12-13, in review of this expectation, keeps the rule as the first criterion
  and adds the two deployment gates as criteria beside it, as [PREETS-OPS-004](PREETS-OPS-004.md) states its gates.
  No requirement is to be written for the rule.

## Acceptance criteria

1. For each request a production ingress forwards to the application, the application receives the request host the
   client sent, port included: a request whose host names a port reaches the application with that port, and one
   whose host names no port reaches it with no port.
2. A production infrastructure change whose plan has any production ingress break criterion 1 is rejected before it
   is applied.
3. A production deployment is reported as succeeded only once a check against every deployed production ingress has
   shown criterion 1 holding, for a request whose host names a port and for one whose host names none; otherwise it
   is reported as failed.
