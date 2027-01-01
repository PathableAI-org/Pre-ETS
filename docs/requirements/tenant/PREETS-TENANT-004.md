---
id: PREETS-TENANT-004
classifications:
  - Functional
dependencies:
  - PREETS-SECURITY-001
---

# Retrieve the selected tenant configuration

## Owner / responsible boundary

Frontend tenant configuration retrieval

## Description

Each request gets the configuration of the tenant it selected, and never another tenant's. When that configuration can't
be used, the request fails instead of falling back to another one. An operator's edit to a tenant file takes
effect within a known time.

## Definitions

- **Default cache lifetime:** 30 minutes.

## Rationale

Consumers need the configuration corresponding to the selected tenant. Missing static configuration and a broken
tenant file are system failures, not unknown hosts, and must not silently substitute another file or look like a
mistyped address.

A tenant's configuration can change while requests are served. A change need not apply at once, only within a known time, so configuration can be cached and shared rather than read from disk on every
request. Users and auditors rely on how long a tenant's configuration can lag an edit, so that bound is part of this
contract. A request that mixed two versions of a configuration could act on settings that never existed together.

A consumer can receive the parsed configuration whole because tenant configuration holds no secret material, as
[PREETS-SECURITY-001](../security/PREETS-SECURITY-001.md) requires.

## Acceptance criteria

1. For two selected aliases with distinct configuration files, consumers receive their corresponding parsed values,
   including across interleaved requests, without substitution of another tenant's configuration.
2. When an alias is selected, a
   configuration directory that is not usable produces actual HTTP 500 without fallback, in host mode and in static mode. A host-mode host that selects no alias follows
   PREETS-TENANT-005 instead.
3. In static mode, an existing usable tenant file for the static alias supplies its parsed configuration.
4. In static mode, a missing tenant file for the static alias produces an actual HTTP 500 response without fallback.
5. With a usable directory, a missing host-mode file produces ordinary HTTP 404 with no fallback, as for a tenant
   not found. A missing static-mode file follows AC4.
6. With a usable directory, an unreadable or malformed selected file produces actual HTTP 500 without fallback, in
   host mode and in static mode. Invalid JSON and schema-invalid configuration are malformed files; directory failures follow AC2.
7. Every request that starts more than one cache lifetime after an edit to the tenant file of its
   selected alias receives the edited file's outcome and configuration. A cached configuration expires one
   cache lifetime after its tenant file was read, counted from when the read began, however late it was cached; using
   it does not extend that.
8. Every tenant-dependent step of one request uses the same configuration, including when the selected file is
   edited, removed or broken, or the directory becomes unusable, during the request.
9. Only parsed configuration is cached. The failure outcomes of AC2 and AC4 to AC6 apply to a request that finds no
   cached configuration for its selected alias; while one remains, the request uses it. Once a tenant file is added
   or fixed, no request fails because of an earlier request's failure.
10. When the cache is unavailable, a request reads its selected tenant file and ends with the outcome that file gives;
    an unavailable cache alone never produces HTTP 404 or HTTP 500.
11. The cache lifetime is the one the system configuration sets, or the default cache lifetime when it sets none.

## Open questions

None.
