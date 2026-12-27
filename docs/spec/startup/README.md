# Startup

The startup phase: what each container of a deployment does at each of its starts, before it takes traffic. The
glossary's terms are in the root [`GLOSSARY.md`](../../../GLOSSARY.md).

- **Kind of run:** one container's start, from the Start logging stage to a started deployment or a failed start. A deployment starts when at least one of its containers does, as the
  [pipeline](pipeline.md#each-containers-start) says.
- **Environment:** the process a start runs in and the external services it reaches, which no claim here constrains: any
  service may reply in any way, or not at all. The phase assumes nothing of them, so it has no environment file.
- **Subject:** the system configuration a deployment is given, invalid states included; it is the
  [startup pipeline](pipeline.md)'s root evidence, and each setting owner contributes its settings to
  [the mechanism](system_configuration.md).
- **Result:** what a completed start gives, in [`result.md`](result.md): the valid system configuration it started
  with and the values it gives each setting a stage uses, and the outcome of every start, with what a failed one names.

The request phase takes a startup result only through the [phase boundary](../system/start.md), which opens this phase's
result and the request phase's [environment](../request/environment.md). No file here opens a file under `request/`.

Files: [pipeline.md](pipeline.md), [result.md](result.md), [system_configuration.md](system_configuration.md),
[health_checks.md](health_checks.md), [session_store.md](session_store.md), [telemetry.md](telemetry.md),
[logging.md](logging.md).

## Claim map

Claims the startup files hold. SPEC-PIPE-001, SPEC-PIPE-003 and SPEC-PIPE-004, whose startup halves
[pipeline.md](pipeline.md) holds, are in the [root pipeline claims](../README.md#pipeline-claims); the claims about the
settings a deployment starts with taken as a whole are in the [process start claims](../README.md#process-start-claims).

### Container start claims

Claims about the order of one container's start, how it runs its startup health checks, and how it ends.

| ID             | Claim                                                                                                                                                                                                                                | Shape       | Serves                                           | Held by                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| SPEC-START-001 | No external service other than the collector is ever checked before telemetry is ready                                                                                                                                               | Order       | design, visible                                  | [pipeline.md](pipeline.md)                                                                               |
| SPEC-START-002 | No container's start ever completes while an external service its system configuration configures has not accepted that start's request, or while telemetry is on and has not started                                                | Computation | PREETS-OPS-006 AC4; PREETS-OPS-011 AC1           | [result.md](result.md); [session_store.md](session_store.md); [health_checks.md](health_checks.md)       |
| SPEC-START-003 | No container's start with telemetry off ever fails because of telemetry or its collector                                                                                                                                             | Computation | PREETS-OPS-006 AC1                               | [result.md](result.md); [telemetry.md](telemetry.md)                                                     |
| SPEC-START-004 | A failed start never names an external service whose startup health check did not fail, and one that fails because of an external service always names at least one whose check did, each with one reason                            | Computation | PREETS-OPS-010 AC3, AC5                          | [result.md](result.md); [health_checks.md](health_checks.md)                                             |
| SPEC-START-005 | What a start reports about a startup health check, in the process output or through telemetry, never carries a credential, an IP address or a port                                                                                   | Computation | PREETS-OPS-010 AC4; PREETS-SECURITY-003 AC1, AC2 | [health_checks.md](health_checks.md); [session_store.md](session_store.md); [telemetry.md](telemetry.md) |
| SPEC-START-006 | A failed start always names every external service whose startup health check failed                                                                                                                                                 | Computation | design, visible                                  | [result.md](result.md)                                                                                   |
| SPEC-START-007 | What a start reports about a startup health check, in the process output or through telemetry, never carries the hostname of the external service it checked, or any other part of its address beyond those SPEC-START-005 keeps out | Computation | design, visible                                  | [health_checks.md](health_checks.md); [session_store.md](session_store.md); [telemetry.md](telemetry.md) |
| SPEC-START-008 | No start ever gives valid system configuration before Start telemetry has given telemetry started                                                                                                                                    | Order       | design, visible                                  | [pipeline.md](pipeline.md); [result.md](result.md), witnesses                                            |
| SPEC-START-009 | No stage of a start that can fail ever runs before logging has started                                                                                                                                                               | Order       | PREETS-OPS-010 AC1; design, visible              | [pipeline.md](pipeline.md)                                                                               |
| SPEC-START-010 | A part of telemetry that fails to start never stops another part from starting                                                                                                                                                       | Computation | PREETS-OPS-010 AC2; design, visible              | [telemetry.md](telemetry.md)                                                                             |
| SPEC-START-011 | Start telemetry never runs before Validate telemetry settings has given valid telemetry settings                                                                                                                                     | Order       | PREETS-OPS-010 AC1                               | [pipeline.md](pipeline.md); [result.md](result.md)                                                       |

### System configuration claims

Claims about the system configuration a deployment starts with that its mechanism and the session store's contribution
hold, which the [phase boundary](../system/start.md) checks together with every contribution. The claims of tenant
resolution's and sign-in's settings are in their claim maps: [tenant resolution](../tenant_resolution/README.md#claim-map)
holds SPEC-CONFIG-002 and 012, and [sign-in](../sign_in/README.md#claim-map) holds SPEC-CONFIG-005 and 007.

| ID              | Claim                                                                                                                                                                                                                        | Shape       | Serves                                                            | Held by                                                                                                                                                                              |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SPEC-CONFIG-006 | A start that stops on invalid system configuration always names every setting that makes it invalid, and no other setting                                                                                                    | Computation | PREETS-OPS-010 AC3; design, visible                               | [system_configuration.md](system_configuration.md); [tenant_resolution/settings.md](../tenant_resolution/settings.md); [system/start.md](../system/start.md); [result.md](result.md) |
| SPEC-CONFIG-008 | A start never judges system configuration valid or invalid by whether anything a setting names answers, accepts the setting or exists                                                                                        | Computation | design, visible                                                   | [system_configuration.md](system_configuration.md); [system/start.md](../system/start.md)                                                                                            |
| SPEC-CONFIG-009 | A session store address that carries a user name or password is never valid                                                                                                                                                  | Computation | design, visible                                                   | [session_store.md](session_store.md)                                                                                                                                                 |
| SPEC-CONFIG-010 | What a start names for invalid system configuration, in the process output or through telemetry, never carries any setting's value                                                                                           | Computation | PREETS-OPS-010 AC4; PREETS-SECURITY-003 AC1, AC2; design, visible | [system_configuration.md](system_configuration.md); [system/start.md](../system/start.md)                                                                                            |
| SPEC-CONFIG-014 | Valid system configuration never gives a session store password with a session store address, or collector headers with a collector endpoint, whose connection is neither protected in transit nor a same-machine connection | Computation | PREETS-SECURITY-004 AC1, AC2; design, visible                     | [session_store.md](session_store.md); [telemetry.md](telemetry.md); [system_configuration.md](system_configuration.md#how-settings-are-written)                                      |

### Telemetry claims

Claims about telemetry's settings, held by its contribution to the system configuration. The
[phase boundary](../system/start.md#settings-each-stage-requires-and-uses) checks that contribution with every other one.

| ID                 | Claim                                                                                                                                                                        | Shape       | Serves                              | Held by                                                                                                                 |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| SPEC-TELEMETRY-002 | A collector endpoint that is not an absolute URL with a host, or that carries a user name or password, is never valid                                                        | Computation | PREETS-OPS-010 AC1; design, visible | [telemetry.md](telemetry.md)                                                                                            |
| SPEC-TELEMETRY-003 | Collector headers that are set but are not a list of one or more name and value pairs, each with a non-empty name, are never valid                                           | Computation | PREETS-OPS-010 AC1; design, visible | [telemetry.md](telemetry.md)                                                                                            |
| SPEC-TELEMETRY-005 | System configuration that leaves the collector endpoint unset is never valid unless the telemetry switch is set to off                                                       | Computation | PREETS-OPS-010 AC3, AC6             | [telemetry.md](telemetry.md)                                                                                            |
| SPEC-TELEMETRY-006 | Start telemetry is always given, with telemetry on, the collector endpoint the system configuration sets, and the collector headers it sets, or no headers when it sets none | Computation | design                              | [telemetry.md](telemetry.md); [system/start.md](../system/start.md#settings-each-stage-requires-and-uses) (stage table) |
| SPEC-TELEMETRY-007 | With telemetry off, neither the collector endpoint nor the collector headers ever makes system configuration invalid or is given to a stage                                  | Computation | PREETS-OPS-010; design              | [telemetry.md](telemetry.md)                                                                                            |
| SPEC-TELEMETRY-008 | Telemetry is never off unless the telemetry switch is set to off                                                                                                             | Computation | PREETS-OPS-010 AC6                  | [telemetry.md](telemetry.md)                                                                                            |
| SPEC-TELEMETRY-009 | The process output of a start with telemetry off always says that telemetry is off                                                                                           | Computation | PREETS-OPS-010 AC6                  | [telemetry.md](telemetry.md)                                                                                            |

### Logging claims

Claims about logging's settings and the process output, held by logging's contribution to the system configuration. The
[phase boundary](../system/start.md#settings-each-stage-requires-and-uses) checks that contribution with every other one.

| ID               | Claim                                                                                                  | Shape         | Serves                                 | Held by                  |
| ---------------- | ------------------------------------------------------------------------------------------------------ | ------------- | -------------------------------------- | ------------------------ |
| SPEC-LOGGING-001 | Start logging never fails, whatever the logging settings hold                                          | Computation   | PREETS-OPS-010 AC1; design, visible    | [logging.md](logging.md) |
| SPEC-LOGGING-002 | A deployment that leaves the log level unset always has its process output written at Info and above   | Computation   | design, visible                        | [logging.md](logging.md) |
| SPEC-LOGGING-003 | The process output is never written in the pretty format unless the runtime mode is set to development | Computation   | design, visible                        | [logging.md](logging.md) |
| SPEC-LOGGING-004 | No line PREETS-OPS-010 asks the process output for is ever left out of it because of the log level     | Computation   | PREETS-OPS-010 AC1, AC2, AC3, AC5, AC6 | [logging.md](logging.md) |
| SPEC-LOGGING-005 | Every log record the process output gets once log export has started is also sent through telemetry    | Run over time | design, visible                        | [logging.md](logging.md) |

## Visible outcomes

What an operator sees for each way a start fails, in the outcome names of the [startup result](result.md). The claims say
when each one happens. What a completed start with telemetry off shows, SPEC-TELEMETRY-009 says in full.

| Outcome                      | Claims                           | What an outsider sees                                                                                     | Serves                  |
| ---------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------- |
| Invalid system configuration | SPEC-CONFIG-006                  | The process output names a setting at fault                                                               | PREETS-OPS-010 AC3      |
| Invalid system configuration | SPEC-CONFIG-006, SPEC-CONFIG-010 | Each setting named has a line of its own, which gives its variable and says that it is missing or invalid | design, visible         |
| Telemetry failed to start    | SPEC-START-011                   | The process output says that telemetry failed to start, and names a part of telemetry that failed         | PREETS-OPS-010 AC1, AC2 |
| Telemetry failed to start    | SPEC-START-011                   | The process output names every part of telemetry that failed                                              | design, visible         |
| Service did not answer       | SPEC-START-002, SPEC-START-004   | The process output names a service whose startup health check failed                                      | PREETS-OPS-010 AC3      |
| Service did not answer       | SPEC-START-002, SPEC-START-004   | The process output says that the startup health check of the service it names failed                      | PREETS-OPS-010 AC5      |

- **A line for each setting, by its variable:** an operator sets variables, so the line says which one to change and whether
  to add or correct it. Not promised, because a later version may rename a variable or add detail that holds no value.
- **Every part of telemetry that failed, at once:** an operator sees them all in one start. Not promised, because
  PREETS-OPS-010 asks for one, and a later part may only make sense once another has started.

What telemetry shows of a failed start follows from SPEC-LOGGING-005: the log records that name what failed are sent through it once log
export has started. When the collector is the service that did not answer, it receives none of them.
