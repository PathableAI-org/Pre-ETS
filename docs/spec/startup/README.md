# Startup

The startup phase: what a deployment does once, before it takes traffic. The glossary's terms are in the root
[`GLOSSARY.md`](../../../GLOSSARY.md).

- **Kind of run:** one deployment start, from the Validate system configuration stage to a started deployment or a
  stopped start.
- **Environment:** the process a start runs in, which no claim here constrains; the phase assumes nothing of it, so it
  has no environment file.
- **Subject:** the system configuration a deployment is given, invalid states included; it is the
  [startup pipeline](pipeline.md)'s root evidence, and each setting owner contributes its settings to
  [the mechanism](system_configuration.md).
- **Result:** what a completed start gives, in [`result.md`](result.md): the valid system configuration it started
  with and the values it gives each setting a stage uses, and the outcome of Validate system configuration as a function
  of the system configuration.

The request phase takes a startup result only through the [phase boundary](../system/start.md), which opens this phase's
result and the request phase's [environment](../request/environment.md). No file here opens a file under `request/`.

Files: [pipeline.md](pipeline.md), [result.md](result.md), [system_configuration.md](system_configuration.md),
[session_store.md](session_store.md), [telemetry.md](telemetry.md).

## Claim map

Claims the startup files hold. SPEC-PIPE-001's startup half (`startedOnlyAfterValidation` in
[pipeline.md](pipeline.md)) is in the [root pipeline claims](../README.md#pipeline-claims); the claims about the settings
a deployment starts with taken as a whole are in the [process start claims](../README.md#process-start-claims).

### System configuration claims

Claims about the system configuration a deployment starts with that its mechanism and the session store's contribution
hold, which the [phase boundary](../system/start.md) checks together with every contribution. The claims of tenant
resolution's and sign-in's settings are in their claim maps: [tenant resolution](../tenant_resolution/README.md#claim-map)
holds SPEC-CONFIG-002 and 012, and [sign-in](../sign_in/README.md#claim-map) holds SPEC-CONFIG-005 and 007.

| ID              | Claim                                                                                                                                                       | Shape       | Serves                                                       | Held by                                                                                                                                                      |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SPEC-CONFIG-006 | Validate system configuration always names, for invalid system configuration, every setting that makes it invalid, and no other setting                     | Computation | PREETS-OPS-010 AC3; design, visible                          | [system_configuration.md](system_configuration.md); [tenant_resolution/settings.md](../tenant_resolution/settings.md); [system/start.md](../system/start.md) |
| SPEC-CONFIG-008 | Validate system configuration never judges system configuration valid or invalid by whether anything a setting names answers, accepts the setting or exists | Computation | design, visible                                              | [system_configuration.md](system_configuration.md); [system/start.md](../system/start.md)                                                                    |
| SPEC-CONFIG-009 | A session store address that carries a user name or password is never valid                                                                                 | Computation | design, visible                                              | [session_store.md](session_store.md)                                                                                                                         |
| SPEC-CONFIG-010 | What Validate system configuration names for invalid system configuration never carries any setting's value                                                 | Computation | PREETS-OPS-010 AC4; PREETS-SECURITY-003 AC2; design, visible | [system_configuration.md](system_configuration.md); [system/start.md](../system/start.md)                                                                    |

### Telemetry claims

Claims about telemetry's settings, held by its contribution to the system configuration. The
[phase boundary](../system/start.md#settings-each-stage-requires-and-uses) checks that contribution with every other one.

| ID                 | Claim                                                                                                                                                    | Shape       | Serves                              | Held by                                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| SPEC-TELEMETRY-001 | System configuration that leaves the collector endpoint unset is never valid                                                                             | Computation | PREETS-OPS-010 AC1; design, visible | [telemetry.md](telemetry.md)                                                                                            |
| SPEC-TELEMETRY-002 | A collector endpoint that is not an absolute URL with a host, or that carries a user name or password, is never valid                                    | Computation | PREETS-OPS-010 AC1; design, visible | [telemetry.md](telemetry.md)                                                                                            |
| SPEC-TELEMETRY-003 | Collector headers that are set but are not a list of one or more name and value pairs, each with a non-empty name, are never valid                       | Computation | PREETS-OPS-010 AC1; design, visible | [telemetry.md](telemetry.md)                                                                                            |
| SPEC-TELEMETRY-004 | Start telemetry is always given the collector endpoint the system configuration sets, and the collector headers it sets, or no headers when it sets none | Computation | design                              | [telemetry.md](telemetry.md); [system/start.md](../system/start.md#settings-each-stage-requires-and-uses) (stage table) |
