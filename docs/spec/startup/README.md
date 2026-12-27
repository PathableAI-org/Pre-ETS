# Startup

The startup phase: what each container of a deployment does at each of its starts, before it takes traffic. The
glossary's terms are in the root [`GLOSSARY.md`](../../../GLOSSARY.md).

- **Kind of run:** one container's start, from the Start logging stage to a started deployment or a failed start. A deployment starts when at least one of its containers does, as the
  [pipeline](pipeline.md#each-containers-start) says.
- **Environment:** the process a start runs in, the external services it reaches and the tenant files it finds, which no
  claim here constrains: any service may reply in any way, or not at all, and any tenant file may be broken. The phase assumes nothing of them, so it has no environment file.
- **Subject:** the system configuration a deployment is given, invalid states included; it is the
  [startup pipeline](pipeline.md)'s root evidence, and each setting owner contributes its settings to
  [the mechanism](system_configuration.md).
- **Result:** what a completed start gives, in [`result.md`](result.md): the valid system configuration it started
  with and the values it gives each setting a stage uses, and the outcome of every start.

The request phase takes a startup result only through the [phase boundary](../system/start.md), which opens this phase's
result and the request phase's [environment](../request/environment.md). No file here opens a file under `request/`.

Files: [pipeline.md](pipeline.md), [result.md](result.md), [system_configuration.md](system_configuration.md),
[health_checks.md](health_checks.md), [session_store.md](session_store.md), [telemetry.md](telemetry.md),
[logging.md](logging.md), [tenant_files.md](tenant_files.md).

## Claim map

Claims the startup files hold. SPEC-PIPE-001 and SPEC-PIPE-005, whose startup halves [pipeline.md](pipeline.md)
holds, with [result.md](result.md) for SPEC-PIPE-001, are in the [root pipeline claims](../README.md#pipeline-claims); the claims about the
settings a deployment starts with taken as a whole are in the [process start claims](../README.md#process-start-claims).

### Container start claims

Claims about the order of one container's start, how it runs its startup health checks, and how it ends.

| ID             | Claim                                                                                                                                                                                                                                                             | Shape       | Serves                         | Held by                                                                                                                        |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| SPEC-START-001 | No external service other than the collector is ever checked before telemetry is ready                                                                                                                                                                            | Order       | design, visible                | [pipeline.md](pipeline.md)                                                                                                     |
| SPEC-START-008 | No start ever gives valid system configuration before Start telemetry has given telemetry started                                                                                                                                                                 | Order       | design, visible                | [pipeline.md](pipeline.md); [result.md](result.md), witnesses                                                                  |
| SPEC-START-010 | A part of telemetry that fails to start never stops another part from starting                                                                                                                                                                                    | Computation | design, visible                | [telemetry.md](telemetry.md)                                                                                                   |
| SPEC-START-011 | Start telemetry never runs before Validate telemetry settings has given valid telemetry settings                                                                                                                                                                  | Order       | PREETS-OPS-010 AC1, AC2        | [pipeline.md](pipeline.md); [result.md](result.md)                                                                             |
| SPEC-START-015 | A container's failed start never stops another container of its deployment from starting or serving                                                                                                                                                               | Computation | PREETS-OPS-006 AC4             | [pipeline.md](pipeline.md#each-containers-start)                                                                               |
| SPEC-START-016 | No startup health check ever lasts longer than the health check time limit                                                                                                                                                                                        | Computation | design, visible                | [health_checks.md](health_checks.md)                                                                                           |
| SPEC-START-017 | No failed start ever waits longer than the failed start send limit for its collector to accept its telemetry                                                                                                                                                      | Computation | design, visible                | [telemetry.md](telemetry.md)                                                                                                   |
| SPEC-START-019 | No container's start ever completes unless, during that start, every external service its system configuration configures has accepted a harmless request made with the container's own settings and credentials and, when telemetry is on, telemetry has started | Computation | PREETS-OPS-006 AC5             | [result.md](result.md); [pipeline.md](pipeline.md); [session_store.md](session_store.md); [health_checks.md](health_checks.md) |
| SPEC-START-020 | No container's start with telemetry off ever checks its collector, or fails because of telemetry                                                                                                                                                                  | Computation | PREETS-OPS-006; PREETS-OPS-010 | [result.md](result.md); [telemetry.md](telemetry.md)                                                                           |
| SPEC-START-024 | No stage of a start other than Start logging ever runs before logging has started                                                                                                                                                                                 | Order       | design, visible                | [pipeline.md](pipeline.md)                                                                                                     |
| SPEC-START-025 | Every container's start with valid system configuration completes when every startup health check passes and no other part of the start fails                                                                                                                     | Computation | PREETS-OPS-006 AC1             | [result.md](result.md); [system/start.md](../system/start.md)                                                                  |
| SPEC-START-026 | No container's start ever completes unless, during that start, its configuration directory was usable and every tenant file in it was found readable and valid                                                                                                    | Computation | PREETS-OPS-006 AC5             | [result.md](result.md); [pipeline.md](pipeline.md); [tenant_files.md](tenant_files.md)                                         |
| SPEC-START-029 | No tenant file check ever lasts longer than the tenant file check time limit                                                                                                                                                                                      | Computation | design, visible                | [tenant_files.md](tenant_files.md)                                                                                             |
| SPEC-START-031 | No container's start in static mode ever completes unless, during that start, its static alias was found to have a tenant file                                                                                                                                    | Computation | PREETS-OPS-006 AC5             | [result.md](result.md); [tenant_files.md](tenant_files.md)                                                                     |
| SPEC-START-036 | The process output of a failed start always names a stage of the start that failed, and gives the error that stage met                                                                                                                                            | Computation | PREETS-OPS-010 AC1, AC2        | [result.md](result.md); [system/start.md](../system/start.md)                                                                  |
| SPEC-START-037 | The process output of a start never says that a stage failed when it did not                                                                                                                                                                                      | Computation | PREETS-OPS-010 AC1             | [result.md](result.md); [system/start.md](../system/start.md)                                                                  |

### System configuration claims

Claims about the system configuration a deployment starts with that its mechanism and the session store's contribution
hold, which the [phase boundary](../system/start.md) checks together with every contribution. The claims of tenant
resolution's and sign-in's settings are in their claim maps: [tenant resolution](../tenant_resolution/README.md#claim-map)
holds SPEC-CONFIG-002 and 012, and [sign-in](../sign_in/README.md#claim-map) holds SPEC-CONFIG-005 and 007.

| ID              | Claim                                                                                                                                 | Shape       | Serves          | Held by                                                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| SPEC-CONFIG-008 | A start never judges system configuration valid or invalid by whether anything a setting names answers, accepts the setting or exists | Computation | design, visible | [system_configuration.md](system_configuration.md); [system/start.md](../system/start.md)                                                       |
| SPEC-CONFIG-021 | A session store address that neither uses TLS nor names a loopback host is never valid                                                | Computation | design, visible | [session_store.md](session_store.md)                                                                                                            |
| SPEC-CONFIG-022 | Valid system configuration never gives collector headers with an address that neither uses TLS nor names a loopback host              | Computation | design, visible | [telemetry.md](telemetry.md)                                                                                                                    |
| SPEC-CONFIG-023 | A setting whose value is empty is always treated as unset                                                                             | Computation | design, visible | [system_configuration.md](system_configuration.md#every-setting-a-stage-uses)                                                                   |
| SPEC-CONFIG-024 | A setting that gives an external service's address is never valid when the address carries a user name or password                    | Computation | design, visible | [system_configuration.md](system_configuration.md#how-settings-are-written); [session_store.md](session_store.md); [telemetry.md](telemetry.md) |

### Telemetry claims

Claims about telemetry's settings and what the process output says of telemetry, held by its contribution to the system
configuration. SPEC-TELEMETRY-010 and SPEC-TELEMETRY-017 are about a container after its start, which no phase models, so they are held as
rules. The
[phase boundary](../system/start.md#settings-each-stage-requires-and-uses) checks that contribution with every other one.

| ID                 | Claim                                                                                                                                                                                                                             | Shape       | Serves                  | Held by                                                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| SPEC-TELEMETRY-005 | System configuration that leaves the collector endpoint unset is never valid unless the telemetry switch is set to off                                                                                                            | Computation | PREETS-OPS-010 AC4      | [telemetry.md](telemetry.md)                                                                                            |
| SPEC-TELEMETRY-006 | Start telemetry is always given, with telemetry on, the collector endpoint the system configuration sets, and the collector headers it sets, or no headers when it sets none                                                      | Computation | design, visible         | [telemetry.md](telemetry.md); [system/start.md](../system/start.md#settings-each-stage-requires-and-uses) (stage table) |
| SPEC-TELEMETRY-008 | Telemetry is never off unless the telemetry switch is set to off                                                                                                                                                                  | Computation | PREETS-OPS-010 AC4      | [telemetry.md](telemetry.md)                                                                                            |
| SPEC-TELEMETRY-010 | The process output of a running container says that telemetry cannot be delivered always when the container can no longer deliver it to its collector, whether the collector cannot be reached or refuses it, and never otherwise | Computation | PREETS-OPS-010 AC3      | [telemetry.md](telemetry.md)                                                                                            |
| SPEC-TELEMETRY-011 | The process output of a start always says that telemetry is off when it is off, and never when it is on                                                                                                                           | Computation | PREETS-OPS-010 AC4      | [telemetry.md](telemetry.md)                                                                                            |
| SPEC-TELEMETRY-012 | A collector endpoint that is not an absolute URL with a host is never valid                                                                                                                                                       | Computation | PREETS-OPS-010          | [telemetry.md](telemetry.md)                                                                                            |
| SPEC-TELEMETRY-014 | With telemetry off, neither the collector endpoint nor the collector headers ever makes system configuration invalid                                                                                                              | Computation | PREETS-OPS-010          | [telemetry.md](telemetry.md)                                                                                            |
| SPEC-TELEMETRY-015 | Collector headers that are set but are not a list of name and value pairs are never valid                                                                                                                                         | Computation | PREETS-OPS-010          | [telemetry.md](telemetry.md)                                                                                            |
| SPEC-TELEMETRY-016 | Collector headers that are set but hold no pair, or hold a pair with an empty name, are never valid                                                                                                                               | Computation | design, visible         | [telemetry.md](telemetry.md)                                                                                            |
| SPEC-TELEMETRY-017 | The loss of its collector never makes a running container stop, or answer a request differently                                                                                                                                   | Computation | PREETS-OPS-015 AC1, AC2 | [telemetry.md](telemetry.md#telemetry-that-is-not-delivered)                                                            |
| SPEC-TELEMETRY-018 | A collector endpoint that has a scheme other than `http` or `https`, or has a query string or fragment that is not empty, is never valid                                                                                          | Computation | design, visible         | [telemetry.md](telemetry.md)                                                                                            |

### Logging claims

Claims about logging's settings and the process output, held by logging's contribution to the system configuration. The
[phase boundary](../system/start.md#settings-each-stage-requires-and-uses) checks that contribution with every other one.

| ID               | Claim                                                                                                                                | Shape         | Serves          | Held by                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------- | --------------- | ------------------------ |
| SPEC-LOGGING-001 | Start logging never fails, whatever the logging settings hold                                                                        | Computation   | design, visible | [logging.md](logging.md) |
| SPEC-LOGGING-002 | A deployment that leaves the log level unset always has its process output written at Info and above                                 | Computation   | design, visible | [logging.md](logging.md) |
| SPEC-LOGGING-003 | The process output is never written in the pretty format unless the runtime mode is set to development                               | Computation   | design, visible | [logging.md](logging.md) |
| SPEC-LOGGING-006 | Every log record the process output gets, from when log export has started until the container stops, is also sent through telemetry | Run over time | design, visible | [logging.md](logging.md) |

## Limits

- **Each file's own limits:** what a file leaves out, and how big its checks were, is in its Limits section, and what the
  checks of the whole start leave out is in the [composition file](../system/start.md#limits).
- **Not covered:** how a container behaves after its start, but for what the process output says and that a lost collector
  never stops it (SPEC-TELEMETRY-010, SPEC-TELEMETRY-017).
- **Not covered:** whether the earlier deployment keeps serving when a new one does not start (PREETS-OPS-006 AC2),
  because whatever replaces a deployment keeps that, not a start.
