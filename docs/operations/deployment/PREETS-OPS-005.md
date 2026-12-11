---
id: PREETS-OPS-005
area: Deployment
serves:
  - PREETS-TENANT-004
---

# Change a tenant's configuration without a restart

## Description

An operator changes a tenant's configuration by editing its tenant file, without restarting any container. The edit
need not apply at once: every request that starts more than one tenant configuration cache lifetime after the edit
receives the edited file's outcome and configuration, on every container of the deployment.

## Rationale

Operators must be able to change a tenant's configuration without restarting the deployment. A change need not apply
at once, only within a known time, so configuration can be cached and shared rather than read from disk on every
request. An operator who edits a file needs to know when the edit has reached every request.

## Sources

- Decision: Maintainer decisions on 2026-12-08, made while specifying tenant configuration caching and recorded with
  [PREETS-TENANT-004](../../requirements/tenant/PREETS-TENANT-004.md), allow edits to tenant files without a restart,
  applied within a configurable cache lifetime of 30 minutes by default. A cached configuration's lifetime counts from
  when the read of its tenant file began, so a read that overlaps an edit can't keep the old configuration longer than
  one cache lifetime after the edit. Maintainer direction on 2026-12-11 moved these obligations here from
  PREETS-TENANT-004, unchanged in meaning, because only operators notice them.

## Acceptance criteria

1. Editing a tenant file needs no container restart: every request that starts more than one tenant configuration
   cache lifetime after the edit receives the edited file's outcome and configuration.
2. A cached configuration expires one tenant configuration cache lifetime after its tenant file was read, counted from
   when the read began, however late it was cached; using it does not extend that.
3. The deployment's cache lifetime setting sets the tenant configuration cache lifetime, and the default applies when
   the setting is unset.

## Limits

- Tenant configuration cache lifetime: the value of `TENANT_CONFIG_CACHE_TTL`, a positive duration; 30 minutes when
  unset.

## Verification Plan

Running-application check in the local verification mode, with a short cache lifetime and more than one container,
must show that an edit takes effect on every container for requests that start after the lifetime, without a restart,
and that a configuration cached late after a read that overlapped an edit still expires one lifetime after that read
began. Configuration assessment must show the default lifetime when the setting is unset. Expected configuration must
be independent of the application response. A local run with several containers does not show that a deployed
environment shares its cache across containers in the same way.
