# Specifications

This folder holds specs in the `formal-specs` plugin's format: literate Markdown that defines a feature's claims
formally before development. A spec differs from [`docs/requirements`](../requirements/README.md), which states
behavior in words. The repository's rules for specs (claim IDs, spelling, tools, prerequisites, tangling) are in
[`.agents/planning.md`](../../.agents/planning.md#specs).

## What is here

The spec is organized by phase, one folder per kind of run, as
[`.agents/planning.md`](../../.agents/planning.md#specs) says. Each phase's README states its kind of run, environment,
subject and result, with its claim map. Feature folders are cross-cutting and stay at the top level.

- [`model/pipeline.md`](model/pipeline.md): the one model both phases need, the evidence and stage vocabulary both
  pipelines and the phase boundary extend.
- [`health_check/`](health_check/README.md): the health check, the one shared way to find out whether external services
  answer. It is no phase: a stage of a phase runs it, and it opens no phase's files.
  - [`health_check/pipeline.md`](health_check/pipeline.md): the pipeline every health check goes through, what each external
    service defines to be checked, and when a health check passes. It names no service.
  - [`health_check/session_store.md`](health_check/session_store.md) and
    [`health_check/collector.md`](health_check/collector.md): each external service's harmless request, what it accepts
    and its error conditions.
- [`startup/`](startup/README.md): the startup phase, one run for each container's start.
  - [`startup/pipeline.md`](startup/pipeline.md): the one startup pipeline each container passes through at each of its
    starts before it takes traffic, which gives the started deployment.
  - [`startup/result.md`](startup/result.md): how a container's start ends, what a failed one names and what a
    completed one gives.
  - [`startup/health_checks.md`](startup/health_checks.md): what a start adds to the shared health check: which
    external services it checks, the time limit and what a failed check reports.
  - [`startup/system_configuration.md`](startup/system_configuration.md): the shared mechanism every setting follows,
    which names no setting: when the system configuration a deployment starts with is valid, what valid system
    configuration gives the stages that use settings, and what invalid system configuration names, without any value. Each
    setting owner contributes its own settings by opening it.
  - [`startup/tenant_files.md`](startup/tenant_files.md): the rules of the tenant file check: which files a start reads,
    when one passes, the time limit and what a failed check reports.
  - [`startup/session_store.md`](startup/session_store.md): the session store's settings, which several features use,
    as a contribution to the system configuration, and where a start finds the session store.
  - [`startup/telemetry.md`](startup/telemetry.md): telemetry's settings, the telemetry switch, collector endpoint and
    collector headers, as a contribution to the system configuration, what valid telemetry settings give the Start
    telemetry stage, its parts, and the collector's startup health check.
  - [`startup/logging.md`](startup/logging.md): logging's settings, the log level and runtime mode, as a contribution to
    the system configuration, how the Start logging stage writes the process output, and what reaches telemetry.
- [`request/`](request/README.md): the request phase, one run for each request.
  - [`request/pipeline.md`](request/pipeline.md): the one request pipeline every spec adds its rows to, checked in
    Alloy, rooted at the raw request.
  - [`request/environment.md`](request/environment.md): the environment every request assumes, its `wellFormed`
    predicate and its witnesses.
  - [`request/tenancy.md`](request/tenancy.md): the model of a deployment's configuration directory, tenant files and
    tenants, which reads its resolution mode and static alias from the request environment.
  - [`request/request.md`](request/request.md): the shared model of a request, the resolution fields it carries, its
    session and its admission outcome.
  - [`request/session.md`](request/session.md): the shared model of users and sessions, and the states a session is in.
  - [`request/response.md`](request/response.md): the shared model of the statuses and responses outcomes map to.
- [`system/start.md`](system/start.md): the phase boundary between startup and request. It opens the startup result, the request
  environment, every settings contribution and both pipelines; it holds `builds`, the check that a built environment is
  well-formed, a check that every startup result fits one, Receive request, the claims that span both pipelines, and the stage
  table that says which stage uses which setting.
- [`system.md`](system.md): the claims that span tenant resolution, session admission and the callback, checked with
  every feature's decision tables open together, and the rules for what
  telemetry and logs never carry and how a service credential is sent, whichever part of the system does it.
- [`tenant_resolution/`](tenant_resolution/README.md): how a request gets its one tenant, and its two failure outcomes,
  and tenant resolution's settings.
- [`session_admission/`](session_admission/README.md): which requests a session lets in, and what a refused request
  gets back.
- [`session_lifetime/`](session_lifetime/README.md): how a session is renewed, expires and is logged out, the same on
  every container, and what a request gets while the session store cannot answer.
- [`sign_in/`](sign_in/README.md): how a session comes to exist through fresh authentication at the tenant's identity
  provider, held to the tenant the sign-in began under, what a logout answers, which view a tab is left on after its own
  logout, and what the signed-out page says, and sign-in's settings.
- [`tab_coordination/`](tab_coordination/README.md): how the tabs of one session agree on its state, and when each
  hides, shows again or ends its view of it, apart from the tab a logout was sent from, which the sign-in rules set.

## Pipeline claims

Claims about the [startup pipeline](startup/pipeline.md) and the [request pipeline](request/pipeline.md) that no single
feature owns. They span both phases, so the [phase boundary](system/start.md) holds them. Feature claims checked in the request
pipeline stay in their feature's claim map.

| ID            | Claim                                                                                        | Shape | Serves                  | Held by                                                                                                                |
| ------------- | -------------------------------------------------------------------------------------------- | ----- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| SPEC-PIPE-001 | No request is ever served by a deployment that did not start with valid system configuration | Order | PREETS-OPS-006 AC2, AC5 | [startup/pipeline.md](startup/pipeline.md); [startup/result.md](startup/result.md); [system/start.md](system/start.md) |
| SPEC-PIPE-005 | No request is ever served by a container whose start did not complete                        | Order | PREETS-OPS-006 AC4      | [startup/pipeline.md](startup/pipeline.md); [system/start.md](system/start.md)                                         |

## Process start claims

Claims about the settings a deployment starts with taken as a whole, held by the phase boundary file
[system/start.md](system/start.md), which opens the mechanism and every contribution, with the contribution files that
state each setting's own part. The claims about the system configuration's mechanism and about logging's, telemetry's and
the session store's settings are in the [startup claim map](startup/README.md#claim-map).

| ID              | Claim                                                                                                                                                | Shape       | Serves          | Held by                                                                         |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | --------------- | ------------------------------------------------------------------------------- |
| SPEC-CONFIG-003 | No setting that no stage uses ever makes system configuration invalid                                                                                | Computation | design, visible | system/start.md; [tenant_resolution/settings.md](tenant_resolution/settings.md) |
| SPEC-CONFIG-004 | System configuration is never valid while a setting that some stage requires is missing, or a setting that some stage uses is invalid                | Computation | design, visible | startup/system_configuration.md, properties; system/start.md                    |
| SPEC-CONFIG-011 | Every system configuration that is valid in static mode has a valid static alias, and every one that is valid in host mode has a valid base hostname | Computation | design, visible | system/start.md; [tenant_resolution/settings.md](tenant_resolution/settings.md) |
| SPEC-CONFIG-013 | No setting is ever required or used because of the value of a setting that has another setting owner                                                 | Computation | design, visible | system/start.md                                                                 |
| SPEC-CONFIG-020 | No stage is ever given a setting that no stage uses                                                                                                  | Computation | design          | system/start.md; [startup/telemetry.md](startup/telemetry.md)                   |

## System claims

Claims that span features: each names the outcomes of more than one feature, which the `formal-specs` layout rule
keeps out of every feature folder, holds only under more than one feature's tables, or is about what every part of the
system writes, exports or sends. [system.md](system.md) opens
every feature's decision tables and checks them together.

| ID           | Claim                                                                                                                                                                                                                                                                                                                                                                                                           | Shape       | Serves                                        | Held by                                                 |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | --------------------------------------------- | ------------------------------------------------------- |
| SPEC-SYS-001 | An admitted request was resolved, and its session belongs to the tenant resolution selected                                                                                                                                                                                                                                                                                                                     | Computation | PREETS-SESSION-005 AC3                        | system.md                                               |
| SPEC-SYS-002 | No request is admitted while the configuration directory is unusable                                                                                                                                                                                                                                                                                                                                            | Computation | PREETS-TENANT-004 AC2; PREETS-SESSION-005 AC3 | system.md                                               |
| SPEC-SYS-003 | No telemetry or application log output, from the server or the browser, ever carries a value that PREETS-SECURITY-003 excludes from it                                                                                                                                                                                                                                                                          | Computation | PREETS-SECURITY-003 AC1, AC2, AC3, AC4        | [system.md](system.md#what-telemetry-and-logs-carry)    |
| SPEC-SYS-007 | No container ever sends a service credential over a connection that is not protected in transit, a same-machine connection or a local development connection                                                                                                                                                                                                                                                    | Computation | PREETS-SECURITY-004 AC1, AC2, AC3, AC4        | [system.md](system.md#how-service-credentials-are-sent) |
| SPEC-SYS-008 | No container ever sends a service credential to a learned address, unless the address came over a same-machine connection, a local development connection, or a connection to a verified service on whose protected path nobody could have altered the address                                                                                                                                                  | Computation | PREETS-SECURITY-004 AC2                       | [system.md](system.md#how-service-credentials-are-sent) |
| SPEC-SYS-009 | Every connection a container uses to its session store is one on whose protected path nobody can read or alter what it carries and on which the store was verified before any session or sign-in data was sent, unless neither the session store address nor the address the connection uses asks for a protected connection, and the connection is a same-machine connection or a local development connection | Computation | PREETS-SECURITY-005 AC1, AC2                  | [system.md](system.md#how-the-session-store-is-reached) |
| SPEC-SYS-010 | No container ever sends a service credential over a connection that is not protected in transit when the address it uses for that connection asks for a protected connection                                                                                                                                                                                                                                    | Computation | PREETS-SECURITY-004 AC2, AC4                  | [system.md](system.md#how-service-credentials-are-sent) |
| SPEC-SYS-011 | When a connection to an address that asks for a protected connection fails, no container ever sends the credential to an address that asks for an unprotected connection instead                                                                                                                                                                                                                                | Computation | PREETS-SECURITY-004 AC4                       | [system.md](system.md#how-service-credentials-are-sent) |

### Claims with no ID

A callback the session store cannot answer and a request whose session it cannot answer get the same status. The claim
has no `SPEC-SYS` ID because no hand-over between features sets that status. SPEC-SESSION-019
(`sessionUnavailableAlways500` in [responses.md](session_admission/responses.md)) and SPEC-SESSION-031
(`unavailableGets500` in [callback.md](sign_in/callback.md)) each pin it to the one `Http500` status of the shared
[response model](request/response.md), as PREETS-SESSION-006 AC4 and AC5 each require HTTP 500. A change that gives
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
