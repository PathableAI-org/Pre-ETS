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
application the request host the client sent, port included. The application receives the host exactly as the client
sent it, with the client's port when the client sent one and with no port when the client sent none. This one rule
serves both tenant selection and the sign-in callback-origin check.

## Rationale

Tenant selection in host mode follows the request host, and a sign-in callback is checked against the tenant's
origin, which includes the port. An ingress that rewrites the host sends requests to the wrong tenant or to none, and
one that adds, drops or changes the port makes sign-in callbacks fail. The application cannot detect the
rewrite, because it sees only the host it is given, so the team shipping infrastructure must not change it.
[PREETS-OPS-004](PREETS-OPS-004.md) gates the same ingress on test-seam blocking; this expectation adds what the
ingress must keep, the client's host, and leaves that gate as it is.

## Sources

- Decision: Maintainer decisions on 2026-12-12, made while planning
  [spec #743](https://github.com/PathableAI-org/Pre-ETS/issues/743) by interview. The maintainer accepted that every
  production ingress delivers the host the client sent, port included; that this one rule serves both tenant
  selection under PREETS-TENANT-003 and the sign-in callback-origin check under PREETS-SESSION-002; that the request
  scheme at ingress and how the application reads the request host are outside it; and this verification plan, with
  its two checks as durable deployment gates whose consumer is every production deployment, both gaps until a
  deployment pipeline exists.

## Acceptance criteria

1. For every request a production ingress passes to the application, the application receives the request host the
   client sent, with the same port when the client sent one and with no port when the client sent none.

## Verification Plan

Two checks, each a durable deployment gate whose consumer is every production deployment, as
[PREETS-OPS-004](PREETS-OPS-004.md)'s are:

- A deployed-environment check against every production ingress must show that the application receives the host
  the client sent, port included, for a request that names a port and for one that names none.
- A policy check of planned infrastructure must reject a plan in which any production ingress rewrites the request
  host, port included, before the change is applied.

Both are gaps until a deployment pipeline exists. The deployed check covers the ingresses and hosts it probes; the
policy check covers the planned infrastructure it reads, not what was deployed.
