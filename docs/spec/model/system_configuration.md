# System configuration rules

System configuration is the settings a deployment starts with and keeps for its lifetime, as the root
[`GLOSSARY.md`](../../../GLOSSARY.md) defines it. These rules say when it is valid, cache lifetime included. The
pipeline's Validate system configuration stage applies them. They are properties in plain words and tables of named
examples, reviewed and not tool-checked, for tests of the code to derive from. Each claim's sentence is in the
[claim map](../README.md#system-configuration-claims).

## Valid system configuration

### Properties

SPEC-TENANT-020 uses these definitions and properties:

- A base hostname is a hostname, as the glossary defines it. One label is enough: `localhost` is a valid base
  hostname, as local development's `springfield.localhost` needs. Letter case doesn't matter, because SPEC-TENANT-019
  ([tenant resolution](../tenant_resolution/README.md#claim-map)) compares hosts ignoring it.
- Every mode requires a known resolution mode and a configuration directory; host mode also requires a base
  hostname, and static mode a static alias. The cache lifetime is never required.
- Static mode never needs a base hostname, and host mode never needs a static alias. A static alias set in host mode,
  or a base hostname set in static mode, is ignored, whatever its value.
- A static alias is never corrected: `Springfield` is refused, not lowercased.
- What happens to invalid system configuration is SPEC-PIPE-001, in the [pipeline](../pipeline.md).

### Named examples

| Resolution mode | Configuration directory | Base hostname       | Static alias   | Valid? | Why                                           |
| --------------- | ----------------------- | ------------------- | -------------- | ------ | --------------------------------------------- |
| Host            | named                   | `example.test`      | none           | Yes    | Host mode with its base hostname              |
| Host            | named                   | none                | none           | No     | Host mode needs a base hostname               |
| Host            | named                   | `example.test`      | `springfield`  | Yes    | An unused static alias is harmless            |
| Host            | named                   | `example.test`      | `Spring field` | Yes    | An unused static alias is ignored             |
| Host            | named                   | `example..test`     | none           | No     | The base hostname must be valid               |
| Host            | named                   | `localhost`         | none           | Yes    | One label is a hostname                       |
| Host            | named                   | `Example.Test`      | none           | Yes    | Letter case doesn't matter                    |
| Host            | named                   | `example.test.`     | none           | No     | A base hostname has no final dot              |
| Host            | named                   | `example.test:3000` | none           | No     | A base hostname has no port                   |
| Static          | named                   | `example..test`     | `springfield`  | Yes    | An unused base hostname is ignored            |
| Static          | named                   | none                | `Springfield`  | No     | A static alias is never lowercased            |
| Static          | named                   | none                | `springfield`  | Yes    | Static mode needs no base hostname            |
| Static          | named                   | `example.test`      | none           | No     | Static mode needs a static alias              |
| Host            | none                    | `example.test`      | none           | No     | Every mode needs a directory                  |
| none            | named                   | `example.test`      | `springfield`  | No     | A resolution mode must be named               |
| `subdomain`     | named                   | `example.test`      | none           | No     | Not a known resolution mode                   |
| Static          | named                   | none                | `north shore`  | No     | The static alias must be a valid tenant alias |

## Cache lifetime

### Properties

SPEC-TENANT-027 follows from these properties:

- The cache lifetime is optional in every resolution mode and is 30 minutes when it is not named.
- A named cache lifetime must be a positive duration: zero would cache nothing, and a negative or unreadable one has
  no meaning. A deployment with any other value does not start, as SPEC-PIPE-001 says.

### Named examples

The cache lifetime is independent of the resolution mode, so its examples take a configuration that is otherwise valid.

| Cache lifetime | Valid? | Why                                     |
| -------------- | ------ | --------------------------------------- |
| none           | Yes    | Unnamed, it is 30 minutes               |
| 30 minutes     | Yes    | The default, named                      |
| 1 second       | Yes    | Any positive duration                   |
| 0 seconds      | No     | A cached configuration would never last |
| −5 minutes     | No     | A duration must be positive             |
| `soon`         | No     | Not a duration                          |
