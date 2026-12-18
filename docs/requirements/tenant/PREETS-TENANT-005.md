---
id: PREETS-TENANT-005
classifications:
  - Functional
---

# Treat invalid host-based tenants as not found

## Owner / responsible boundary

Frontend HTTP and browser boundaries

## Description

A host-mode tenant-dependent request must receive HTTP 404 Not Found, without fallback tenant context or
configuration, if any of the following is true:

- its host selects no alias;
- its alias is unknown.

A host-mode tenant-dependent request whose host selects no alias must receive HTTP 404 even if the configuration
directory is unusable, so that a domain that doesn't exist looks like one. An alias must be considered unknown if all of
the following are true:

- the configuration directory is usable;
- the directory has no tenant file for the alias;
- no cached configuration remains for the alias under [PREETS-TENANT-004](PREETS-TENANT-004.md).

An alias must not be considered unknown while the configuration directory is unusable; PREETS-TENANT-004's HTTP 500
applies instead. Invalid-tenant navigation must appear like ordinary navigation to a page that does not exist. A
static-mode request must not be rejected because of its host.

## Rationale

Invalid tenant navigation must look like an ordinary missing page and must not expose another tenant through fallback.

## Sources

- [PREETS-TENANT-001](../deprecated/tenant/PREETS-TENANT-001.md), the retired requirement this one replaces.

## Acceptance criteria

1. A host that selects no alias under [PREETS-TENANT-003](PREETS-TENANT-003.md) receives HTTP 404 for tenant-dependent requests, including
   while the configuration directory is unusable.
2. With a usable configuration directory and no cached configuration for its alias (PREETS-TENANT-004 AC9), a
   matching host whose alias has no tenant file receives HTTP 404 without substituting a configured tenant.
3. Each failure of AC1 and AC2 provides no successful tenant context or fallback configuration.
4. Browser navigation for each failure of AC1 and AC2 presents the application's ordinary missing-page experience rather than
   an access-denied or tenant-resolution diagnostic page.
5. Static mode does not reject a request because of its host. Directory failures, a missing static file, and
   unreadable/malformed selected files follow PREETS-TENANT-004's HTTP 500 rules.

## Open questions

None.

## Verification Plan

HTTP and browser/BDD evidence must establish both invalid-host failure categories as actual HTTP 404 with no fallback and the ordinary missing-page experience, including a host that selects no alias while the configuration directory is unusable. Evidence must distinguish static-mode host exemption from the configuration failures governed by PREETS-TENANT-004. Multiple distinguishable tenants are needed to detect fallback; rendered wording alone does not establish status. No unresolved verification question is identified.
