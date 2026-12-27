# Health check

What Pre-ETS does to find out whether the external services it relies on answer. A health check is not a kind of run, so
it is no phase: a stage of a phase runs one, as part of its own run. The glossary's terms are in the root
[`GLOSSARY.md`](../../../GLOSSARY.md).

- **Given:** the external services to check, the settings and credentials to reach each with, and a health check time
  limit. Whoever runs the health check gives all three.
- **Gives:** a report of every failure those services' checks ended with.
- **Left to whoever runs it:** which services it is given, when it runs, and what a service that did not accept means.

Files:

- [pipeline.md](pipeline.md): the one pipeline every health check goes through, what an external service has to define to be
  checked, and when a health check passes. It names no service.
- [session_store.md](session_store.md): the session store, as an external service.
- [collector.md](collector.md): the collector, as an external service.

These files open no file of any phase, so any phase may open them. A service's settings are not here: they are part of the
[system configuration](../startup/system_configuration.md), which the startup phase owns.

## Adding an external service

A new external service adds its own file here, with what the [pipeline](pipeline.md#what-an-external-service-defines) asks
of it, and its setting owner says which setting gives its address, as the
[startup health checks](../startup/health_checks.md) say. It adds no stage to any pipeline.

## Claim map

| ID              | Claim                                                                                                                             | Shape       | Serves          | Held by                    |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------- | --------------- | -------------------------- |
| SPEC-HEALTH-001 | Every health check reports every failure that the check of an external service it is given ends with, and never any other failure | Computation | design, visible | [pipeline.md](pipeline.md) |
| SPEC-HEALTH-002 | How the check of one external service ends never changes what a health check reports of another                                   | Computation | design, visible | [pipeline.md](pipeline.md) |

SPEC-START-016, SPEC-START-019 and SPEC-START-038, in the [startup claim map](../startup/README.md#container-start-claims), rest on these
files too.

## Limits

- **Not modeled:** any run of a health check outside a container's start.
- **Not covered:** an identity provider, which is no external service because only a tenant file names it, and the tenant
  files.
