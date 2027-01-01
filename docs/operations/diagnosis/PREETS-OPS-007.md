---
id: PREETS-OPS-007
area: Diagnosis
serves:
  - PREETS-TENANT-004
  - PREETS-TENANT-005
---

# Tell an unknown tenant from a tenant configuration failure

## Description

For each tenant-dependent request that ends as tenant not found or as a configuration failure, an operator can tell
why: which of the ways a request finds no tenant, or which of the ways a known tenant's configuration fails to load,
caused it, and, where the request selected an alias, which alias. The diagnostic never carries the contents of a
tenant file.

## Rationale

A client sees only two outcomes: a missing page for a tenant not found, and a server error for a configuration
failure. Several different causes reach the client as the same response, and each needs a different fix. A tenant
not found is usually a mistyped or stray host and needs nothing, but a tenant whose file has gone missing in host mode
looks the same to the client. A configuration failure is a defect for operators to fix, and the fix depends on whether
the directory, the static alias's file, or the selected tenant file is at fault. An operator who cannot tell these
apart, or which tenant is affected, cannot say what to change. The diagnostic must not itself expose a tenant's
configuration, whether the selected tenant's or another's.

## Sources

- Decision: Maintainer decisions on 2026-12-11, made while planning this expectation by interview. The maintainer
  accepted the outcomes an operator tells apart, the selected alias, and the rule that no diagnostic record carries a
  tenant file's contents.
- [PREETS-TENANT-004](../../requirements/tenant/PREETS-TENANT-004.md), whose Description says that when a selected
  tenant file is missing in static mode, unreadable or malformed, "the tenant exists, and its configuration is a
  defect for operators to fix".

## Acceptance criteria

1. For each tenant-dependent request that ends as tenant not found or as a configuration failure, an operator can
   tell which one of the following caused it: the host selects no alias; the selected alias has no tenant file in host
   mode; the configuration directory is unusable; the static alias has no tenant file in static mode; the selected
   tenant file is unreadable; or the selected tenant file is malformed.
2. For each such request that selected an alias, an operator can tell which alias it selected.
3. No diagnostic record of a request that ends as tenant not found or as a configuration failure carries the contents
   of any tenant file.
