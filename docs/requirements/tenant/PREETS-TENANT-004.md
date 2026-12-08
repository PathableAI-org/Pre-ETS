---
id: PREETS-TENANT-004
classifications:
  - Functional
dependencies:
  - PREETS-SECURITY-001
---

# Retrieve the selected tenant configuration

**Owner / responsible boundary:** Frontend tenant configuration retrieval

## Description

A frontend consumer must receive the parsed configuration corresponding to its selected tenant. When static mode's
selected configuration file does not exist, the request must receive HTTP 500 Internal Server Error without fallback
configuration.

Configuration that fails to parse prevents the server from starting. Startup checks only this system configuration,
never tenant files, so a missing or broken tenant file never prevents a deployment from starting. When
`TENANT_CONFIG_DIR` parses and a request has selected an alias, a nonexistent directory, a path that is not a
directory, or an unreadable directory produces HTTP 500 in either mode. A host-mode request whose host selects no
alias is a tenant not found under PREETS-TENANT-005 even while the directory is unusable. When the directory is
usable, a missing host-mode tenant file is treated like a tenant not found: ordinary HTTP 404 without fallback. A
missing static-mode selected file, and an unreadable or malformed selected tenant file in either mode, produce HTTP
500 without fallback: the tenant exists, and its configuration is a defect for operators to fix. Malformed includes
invalid JSON or configuration that fails the permitted schema. No separate configured-tenant registry is required to
distinguish file failures.

An operator edits a tenant file without restarting any container. Parsed tenant configuration is cached and shared by
every container of a deployment, and a cached configuration expires one tenant configuration cache lifetime after its
tenant file was read, counted from when the read began, however late it was cached; using it never extends that. An edit therefore reaches every request
that starts more than one cache lifetime after it. Only parsed configuration is cached, so the failure outcomes above
apply to a request that finds no cached configuration for its selected alias, and a tenant file that is added or fixed
takes effect for the next such request. Within one request, every tenant-dependent step uses the same configuration,
even when the file changes during the request. An unavailable cache never turns a request into a tenant not found or a
configuration failure: the request reads the tenant file instead. `TENANT_CONFIG_CACHE_TTL` sets the cache lifetime and
is 30 minutes when unset.

## Rationale

Consumers need the configuration corresponding to the selected tenant. Missing static configuration and a broken
tenant file are system failures, not unknown hosts, and must not silently substitute another file or look like a
mistyped address.

Operators must be able to change a tenant's configuration without restarting the deployment. A change need not apply
at once, only within a known time, so configuration can be cached and shared rather than read from disk on every
request. A request that mixed two versions of a configuration could act on settings that never existed together.

## Sources

- Legacy source label: Functional Requirement; obligation attribution is recorded in the maintainer decisions below.
- Decision: Maintainer approval on 2026-10-03 authorizes this replacement, preserving the approved behavior from
  2026-10-02 and 2026-10-03 except for the explicitly revised request scope and static selector clarification.
- Decision: Maintainer direction on 2026-10-03 resolves B1 and replaces the earlier known-configuration-failure
  distinction with the directory/file outcomes below. The maintainer explicitly preserves static missing-file 500,
  approves unreadable/malformed file 404 in both modes, and directory configuration/access failures 500 in both modes.
- Decision: Maintainer decisions on 2026-12-07, made while specifying tenant resolution and tracked in
  [#644](https://github.com/PathableAI-org/Pre-ETS/issues/644), supersede part of that direction. An unreadable or malformed
  selected file is HTTP 500 in both modes, because only a request that names no tenant should look like a missing page.
  The host is checked before the directory, so an unusable directory is HTTP 500 only once an alias is selected.
  Startup validates system configuration only, so that a deployment can start alongside an earlier one whatever the
  state of the tenant files.
- Decision: Maintainer decisions on 2026-12-08, made while specifying tenant configuration caching, allow edits to
  tenant files without a restart, applied within a configurable cache lifetime of 30 minutes by default; cache only
  parsed configuration, shared by every container of a deployment; and keep one configuration for the whole of a
  request.
  They qualify the file failure outcomes of AC2 and AC4 to AC6 by whether a cached configuration remains. A cached
  configuration's lifetime counts from when the read of its tenant file began, so a read that overlaps an edit can't
  keep the old configuration longer than one cache lifetime after the edit.

## Acceptance criteria

1. For two selected aliases with distinct configuration files, consumers receive their corresponding parsed values,
   including across interleaved requests, without substitution of another tenant's configuration.
2. `TENANT_CONFIG_DIR` is required in every resolution mode and identifies a directory of `{alias}.json` tenant files.
   Configuration that fails to parse prevents the server from starting; tenant files are not read at startup. When the
   setting parses and an alias is selected, a nonexistent directory, a non-directory path, or an unreadable directory
   produces actual HTTP 500 without fallback, in both modes. A host-mode host that selects no alias follows
   PREETS-TENANT-005 instead.
3. In static mode, an existing usable file for `TENANT_STATIC_ALIAS` supplies its parsed configuration.
4. In static mode, a missing selected `{alias}.json` file produces an actual HTTP 500 response without fallback.
5. With a usable directory, a missing host-mode file produces ordinary HTTP 404 with no fallback, as for a tenant
   not found. A missing static-mode file follows AC4.
6. With a usable directory, an unreadable or malformed selected file produces actual HTTP 500 without fallback, in
   both modes. Invalid JSON and schema-invalid configuration are malformed files; directory failures follow AC2.
7. Editing a tenant file needs no container restart: every request that starts more than one tenant configuration cache
   lifetime after the edit receives the edited file's outcome and configuration. A cached configuration expires one
   cache lifetime after its tenant file was read, counted from when the read began, however late it was cached; using
   it does not extend that.
8. Every tenant-dependent step of one request uses the same configuration, including when the selected file is
   edited, removed or broken, or the directory becomes unusable, during the request.
9. Only parsed configuration is cached. The failure outcomes of AC2 and AC4 to AC6 apply to a request that finds no
   cached configuration for its selected alias; while one remains, the request uses it. Once a tenant file is added
   or fixed, no request fails because of an earlier request's failure.
10. When the cache is unavailable, a request reads its selected tenant file and ends with the outcome that file gives;
    an unavailable cache alone never produces HTTP 404 or HTTP 500.
11. `TENANT_CONFIG_CACHE_TTL` sets the cache lifetime and defaults to 30 minutes. A value that is not a positive
    duration is configuration that fails to parse, which prevents startup as AC2 says.

## Design constraints

- `TENANT_CONFIG_DIR` is always required and points to the tenant configuration directory.
- The selected alias maps to `{TENANT_CONFIG_DIR}/{alias}.json`; consumers receive the parsed JSON configuration.
- Static selection uses the existing `TENANT_STATIC_ALIAS` interface.
- Cached tenant configuration is shared by every container of a deployment through Redis, and each request also keeps
  the configuration it first used for the rest of that request. Containers that share a cache share one configuration
  directory.
- Each deployment has its own configuration cache: two deployments, such as an earlier and a later one running side by
  side, never share cached configuration.

## Open questions

None for the directory/file response policies resolved here.

## Implementation dependencies

Implement the approved directory/file distinction at the responsible boundary. No separate configured-tenant
membership source is needed for these outcomes. Preserve the non-secret configuration dependency below.

## Related requirements

- Replaces [PREETS-TENANT-001](../deprecated/tenant/PREETS-TENANT-001.md).
- Used by [PREETS-TENANT-003](PREETS-TENANT-003.md).
- Required content constraint: [PREETS-SECURITY-001](../security/PREETS-SECURITY-001.md).

## Verification Plan

Running-application HTTP and configuration-consuming behavior evidence must establish alias-to-file correspondence and no fallback, including interleaved tenants. Evidence must distinguish configuration parse failure that prevents startup from parsed directory access failures with a selected alias, static missing-file failures, and unreadable/malformed selected-file failures in both modes (HTTP 500), and those from host missing-file failures and hosts that select no alias, including during a directory outage (ordinary HTTP 404). Startup evidence must show that a deployment with missing or malformed tenant files still starts, and that an invalid `TENANT_CONFIG_CACHE_TTL` prevents startup. Running-application evidence with a short cache lifetime and more than one container must show that an edit, a fix, an added file and a broken file each take effect for requests after the lifetime without a restart; that failure outcomes are observed once no cached configuration remains; that a request served while its file changes uses one configuration throughout; and that requests succeed from the tenant files while the cache is unavailable. Existing failure-outcome evidence that changes files between requests may no longer hold unless it waits out or empties the cache. Runtime observability evidence must show, for requests served from the cache, from the file, and from the file during a cache outage, that operators can tell which source each request's configuration came from and that the cache was unavailable. Expected configuration must be independent of the application response. An error message alone does not establish status; configuration assessment alone does not establish application behavior. No unresolved verification question is identified for the approved response policies.

## Delivery references

- [Tenant delivery parent #115](https://github.com/PathableAI-org/Pre-ETS/issues/115): coordinates the selected criteria.
- [S1 — Load and expose the selected non-secret tenant configuration #116](https://github.com/PathableAI-org/Pre-ETS/issues/116): AC 1–3.
- [S3 — Complete approved tenant HTTP and browser failure outcomes #118](https://github.com/PathableAI-org/Pre-ETS/issues/118): AC 2, 4–6.

Published work is tracked in the [tenant delivery plan](../../delivery/tenant-resolution.md). These links do not
establish executed verification evidence.

## Observability

For each request that obtains tenant configuration, operators must be able to determine whether the configuration came
from the cache or from the tenant file, and whether the cache was unavailable so that the request read the file
instead. This lets an operator tell a cached copy from an edit that failed to apply, and notice a cache outage that
leaves requests succeeding. The obligation covers obtaining the configuration; it does not require every later
observation of the request to carry where its configuration came from.
