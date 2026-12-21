# Specifications

This folder holds specs in the `formal-specs` plugin's format: literate Markdown that defines a feature's claims
formally before development. A spec differs from [`docs/requirements`](../requirements/README.md), which states
behavior in words. The repository's rules for specs (claim IDs, spelling, tools, prerequisites, tangling) are in
[`.agents/planning.md`](../../.agents/planning.md#specs).

## What is here

- [`model/tenancy.md`](model/tenancy.md): the shared model of a deployment, its resolution mode, directory and tenant
  files, and tenant resolution's settings, which the deployment reads.
- [`model/request.md`](model/request.md): the shared model of a request, the resolution fields it carries, its session
  and its admission outcome.
- [`model/session.md`](model/session.md): the shared model of users and sessions, and the states a session is in.
- [`model/system_configuration.md`](model/system_configuration.md): the shared mechanism every setting follows, which
  names no setting: when the system configuration a deployment starts with is valid, what valid system configuration
  gives the stages after it, and what invalid system configuration names, without any value. Each feature contributes
  its own settings by opening it.
- [`model/session_store.md`](model/session_store.md): the session store's settings, which several features use, as a
  contribution to the system configuration.
- [`model/telemetry.md`](model/telemetry.md): telemetry's settings, the collector endpoint and collector headers, as a
  contribution to the system configuration, and what valid system configuration gives the Start telemetry stage.
- [`model/response.md`](model/response.md): the shared model of the statuses and responses outcomes map to.
- [`system.md`](system.md): the claims that span tenant resolution, session admission and the callback, checked with
  every feature's decision tables open together.
- [`pipeline.md`](pipeline.md): the one request pipeline every spec adds its rows to, checked in Alloy.
- [`tenant_resolution/`](tenant_resolution/README.md): how a request gets its one tenant, and its two failure outcomes.
- [`session_admission/`](session_admission/README.md): which requests a session lets in, and what a refused request
  gets back.
- [`session_lifetime/`](session_lifetime/README.md): how a session is renewed, expires and is logged out, the same on
  every container, and what a request gets while the session store cannot answer.
- [`sign_in/`](sign_in/README.md): how a session comes to exist through fresh authentication at the tenant's identity
  provider, held to the tenant the sign-in began under, what a logout answers, which view a tab is left on after its own
  logout, and what the signed-out page says.
- [`tab_coordination/`](tab_coordination/README.md): how the tabs of one session agree on its state, and when each
  hides, shows again or ends its view of it, apart from the tab a logout was sent from, which the sign-in rules set.

## Pipeline claims

Claims about the shared [pipeline](pipeline.md) that no single feature owns. Feature claims checked in the pipeline stay
in their feature's claim map.

| ID            | Claim                                                                                        | Shape | Serves                 | Held by     |
| ------------- | -------------------------------------------------------------------------------------------- | ----- | ---------------------- | ----------- |
| SPEC-PIPE-001 | No request is ever served by a deployment that did not start with valid system configuration | Order | PREETS-OPS-006; design | pipeline.md |
| SPEC-PIPE-002 | Starting a deployment never needs anything tenant resolution gives                           | Order | PREETS-OPS-006         | pipeline.md |

## System configuration claims

Claims about the system configuration a deployment starts with, held by the shared
[system configuration](model/system_configuration.md) mechanism and each feature's contribution of settings, checked
together in the [pipeline](pipeline.md#settings-each-stage-requires-and-uses) and applied by its Validate system
configuration stage.

| ID              | Claim                                                                                                                                                                          | Shape       | Serves                                                       | Held by                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| SPEC-CONFIG-001 | No stage after Validate system configuration ever behaves differently for two system configurations that differ only in settings no such stage uses                            | Computation | PREETS-TENANT-003 AC3, AC5; PREETS-TENANT-005 AC3            | pipeline.md, never given; [tenant_resolution/settings.md](tenant_resolution/settings.md#behaves-the-same), behaves the same |
| SPEC-CONFIG-002 | Every cached configuration lasts the cache lifetime the system configuration sets, or the default cache lifetime when it sets none                                             | Computation | PREETS-TENANT-004 AC11                                       | [tenant_resolution/settings.md](tenant_resolution/settings.md)                                                              |
| SPEC-CONFIG-003 | No setting that no stage after Validate system configuration uses ever makes system configuration invalid                                                                      | Computation | design, visible                                              | [tenant_resolution/settings.md](tenant_resolution/settings.md); pipeline.md                                                 |
| SPEC-CONFIG-004 | System configuration is never valid while a setting that some stage after Validate system configuration requires is missing, or a setting that such a stage uses is invalid    | Computation | design, visible                                              | model/system_configuration.md; pipeline.md                                                                                  |
| SPEC-CONFIG-005 | Every sign-in transaction lasts the sign-in transaction lifetime the system configuration sets, or the default sign-in transaction lifetime when it sets none                  | Computation | design, visible                                              | [sign_in/settings.md](sign_in/settings.md)                                                                                  |
| SPEC-CONFIG-006 | Validate system configuration always names, for invalid system configuration, every setting that makes it invalid, and no other setting                                        | Computation | PREETS-OPS-010 AC3; design, visible                          | model/system_configuration.md; model/tenancy.md; pipeline.md                                                                |
| SPEC-CONFIG-007 | System configuration that sets a sign-in transaction lifetime that is not a positive duration, or that is longer than the default sign-in transaction lifetime, is never valid | Computation | design, visible                                              | [sign_in/settings.md](sign_in/settings.md)                                                                                  |
| SPEC-CONFIG-008 | Validate system configuration never judges system configuration valid or invalid by whether anything a setting names answers, accepts the setting or exists                    | Computation | design, visible                                              | model/system_configuration.md; pipeline.md                                                                                  |
| SPEC-CONFIG-009 | A session store address that carries a user name or password is never valid                                                                                                    | Computation | design, visible                                              | [model/session_store.md](model/session_store.md)                                                                            |
| SPEC-CONFIG-010 | What Validate system configuration names for invalid system configuration never carries any setting's value                                                                    | Computation | PREETS-OPS-010 AC4; PREETS-SECURITY-003 AC2; design, visible | model/system_configuration.md; pipeline.md                                                                                  |
| SPEC-CONFIG-011 | Every system configuration that is valid in static mode has a valid static alias, and every one that is valid in host mode has a valid base hostname                           | Computation | design, visible                                              | [model/tenancy.md](model/tenancy.md); [tenant_resolution/settings.md](tenant_resolution/settings.md)                        |
| SPEC-CONFIG-012 | System configuration that sets a cache lifetime that is not a positive duration is never valid                                                                                 | Computation | design, visible                                              | [tenant_resolution/settings.md](tenant_resolution/settings.md)                                                              |
| SPEC-CONFIG-013 | No setting is ever required or used because of the value of a setting that has another setting owner                                                                           | Computation | design, visible                                              | pipeline.md                                                                                                                 |

## Telemetry claims

Claims about telemetry's settings, held by its contribution to the system configuration. The
[pipeline](pipeline.md#settings-each-stage-requires-and-uses) checks that contribution with every other one.

| ID                 | Claim                                                                                                                                                    | Shape       | Serves                              | Held by                                                             |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----------------------------------- | ------------------------------------------------------------------- |
| SPEC-TELEMETRY-001 | System configuration that leaves the collector endpoint unset is never valid                                                                             | Computation | PREETS-OPS-010 AC1; design, visible | [model/telemetry.md](model/telemetry.md)                            |
| SPEC-TELEMETRY-002 | A collector endpoint that is not an absolute URL with a host, or that carries a user name or password, is never valid                                    | Computation | PREETS-OPS-010 AC1; design, visible | [model/telemetry.md](model/telemetry.md)                            |
| SPEC-TELEMETRY-003 | Collector headers that are set but are not a list of one or more name and value pairs, each with a non-empty name, are never valid                       | Computation | PREETS-OPS-010 AC1; design, visible | [model/telemetry.md](model/telemetry.md)                            |
| SPEC-TELEMETRY-004 | Start telemetry is always given the collector endpoint the system configuration sets, and the collector headers it sets, or no headers when it sets none | Computation | design                              | [model/telemetry.md](model/telemetry.md); pipeline.md (stage table) |

## Retired claims

A retired claim ID is never reused. Each row names the claims that replaced it, because its meaning changed.

| ID               | Replaced by      |
| ---------------- | ---------------- |
| SPEC-SESSION-037 | SPEC-SESSION-056 |
| SPEC-SESSION-047 | SPEC-SESSION-059 |
| SPEC-TENANT-020  | SPEC-CONFIG-011  |
| SPEC-TENANT-027  | SPEC-CONFIG-012  |

## System claims

Claims that span features: each names the outcomes of more than one feature, which the `formal-specs` layout rule
keeps out of every feature folder, or holds only under more than one feature's tables. [system.md](system.md) opens
every feature's decision tables and checks them together.

| ID           | Claim                                                                                       | Shape       | Serves                                        | Held by   |
| ------------ | ------------------------------------------------------------------------------------------- | ----------- | --------------------------------------------- | --------- |
| SPEC-SYS-001 | An admitted request was resolved, and its session belongs to the tenant resolution selected | Computation | PREETS-SESSION-005 AC3                        | system.md |
| SPEC-SYS-002 | No request is admitted while the configuration directory is unusable                        | Computation | PREETS-TENANT-004 AC2; PREETS-SESSION-005 AC3 | system.md |

### Claims with no ID

A callback the session store cannot answer and a request whose session it cannot answer get the same status. The claim
has no `SPEC-SYS` ID because no hand-over between features sets that status. SPEC-SESSION-019
(`sessionUnavailableAlways500` in [responses.md](session_admission/responses.md)) and SPEC-SESSION-031
(`unavailableGets500` in [callback.md](sign_in/callback.md)) each pin it to the one `Http500` status of the shared
[response model](model/response.md), as PREETS-SESSION-006 AC4 and AC5 each require HTTP 500. A change that gives
either a different status fails that feature's check, so no planted bug breaks a system check of the claim while both
feature files pass.

## Commands

- `pnpm --filter @pathableai/pre-ets-spec check` runs the Quint and Alloy checks on every spec here and exits non-zero
  if any step failed. It skips a Quint model or Alloy file that already passed unchanged; `--force` checks everything,
  and spec folder names restrict the Quint models and Alloy files (see
  [the check command](../../.agents/planning.md#specs)).
- `pnpm spell:spec` spell checks the Markdown here; add a project word to [`cspell.json`](../../cspell.json). The
  pre-commit hook and CI run it.

CI runs both in the `CI / Spec` job, which the required `CI result` check depends on, so a failing spec check blocks
merging.
