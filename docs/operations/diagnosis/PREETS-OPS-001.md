---
id: PREETS-OPS-001
area: Diagnosis
serves:
  - PREETS-TENANT-004
---

# Tell where a request's tenant configuration came from

## Description

For each request that obtains tenant configuration, an operator can tell whether the configuration came from the
shared tenant configuration cache or from the tenant file, and whether the cache was unavailable so that the request
read the tenant file instead. The expectation covers obtaining the configuration; it does not require every later
observation of the request to carry where its configuration came from.

## Rationale

Users see the same configuration whichever source served it, but an operator's next step differs. A request served
from the cache after an edit looks like an edit that failed to apply unless the operator can see that a cached copy was
used. Requests keep succeeding while the cache is unavailable, because they read the tenant file instead, so a cache
outage goes unnoticed unless the operator can see it.

## Sources

- Decision: Maintainer decisions on 2026-12-08, made while specifying tenant configuration caching and recorded with
  [PREETS-TENANT-004](../../requirements/tenant/PREETS-TENANT-004.md), which established this obligation as that
  requirement's Observability section. It moved here unchanged in meaning when requirements stopped holding operator
  needs.

## Acceptance criteria

1. For each request that obtains tenant configuration, an operator can tell which one of the following supplied it:
   the cache, the tenant file because no cached configuration remained for the selected alias, or the tenant file
   because the cache was unavailable.

## Verification Plan

Runtime telemetry check in the local verification mode. Evidence covers a request served from the cache, one served
from the tenant file, and one served from the tenant file during a cache outage, and shows that an operator can tell
from exported telemetry alone which source each request's configuration came from and that the cache was unavailable.
Limit: it shows the diagnostic leaves a local process, not that a deployed environment's telemetry displays it.
