# System configuration rules

System configuration is the settings a deployment starts with and keeps for its lifetime, as the root
[`GLOSSARY.md`](../../../GLOSSARY.md) defines it. These rules say when it is valid, for each setting they list,
what valid system configuration gives the stages after it, and what invalid system configuration names. The pipeline's
Validate system configuration stage applies them. Each setting in the table under
[every setting a stage uses](#every-setting-a-stage-uses) has its rules here; Limits names the settings these rules do
not yet list.

They are properties in plain words and tables of named examples, reviewed and not tool-checked, for tests of the code to
derive from. Each claim's sentence is in the [claim map](../README.md#system-configuration-claims).

## Every setting a stage uses

### Properties

SPEC-CONFIG-004 uses these definitions and follows from these properties:

- A stage **requires** a setting when it cannot apply its rule unless the setting is set, and **uses** a setting when
  its rule reads the setting's value in this system configuration. A required setting is used. A setting in the table
  below that no stage uses in this system configuration is unused; SPEC-CONFIG-003 keeps such a setting of tenant
  resolution from making system configuration invalid. Whether a setting the table does not list is refused is not
  decided here.
- SPEC-TENANT-020 is tenant resolution's case of SPEC-CONFIG-004.
- The Sign-in handler, not a stage, writes the transaction with its lifetime; Consume sign-in transaction uses the same
  sign-in transaction lifetime, so the setting is used whichever of them reads it first.
- Each setting belongs to the feature whose stage uses it. Its rules are in the section below that names it, or, for
  tenant resolution's other settings, under [valid system configuration](#valid-system-configuration):

  | Feature                                             | Stage                       | Settings                                                                 |
  | --------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------ |
  | [Tenant resolution](../tenant_resolution/README.md) | Select tenant               | Resolution mode, base hostname in host mode, static alias in static mode |
  | Tenant resolution                                   | Take tenant configuration   | Configuration directory, cache lifetime                                  |
  | [Sign-in](../sign_in/README.md)                     | Consume sign-in transaction | Sign-in transaction lifetime                                             |

- No feature is exempt: a setting that only one stage uses is never left for that stage to refuse on its first request,
  so invalid system configuration always stops the deployment before it takes traffic. An operator would notice this
  choice: a bad setting stops a deployment instead of failing requests later. It is kept free to change, not promised,
  because a later setting whose value parses may be safe to refuse on first use instead.
- A setting that is present but empty is set, and invalid: no empty value is a valid value for any setting here. An
  empty value never stands for an unset one, so a half-edited setting is never replaced by its default without the
  operator knowing. An operator would notice this choice. It is kept free to change, so that a later version may read an
  empty value as unset where a deployment tool can only write empty values.
- Whether a setting is valid depends only on its own value and on the settings of its own feature. No setting's validity
  depends on another feature's setting, so each feature's settings here can be read, and changed, on their own. An
  operator would notice this choice. It is kept free to change, so that a later rule may tie two features' settings
  together, such as one lifetime that must outlast another.

### Named examples

Each example sets a valid configuration directory and changes only what its row names.

| Resolution mode | Tenant resolution settings                         | Sign-in transaction lifetime | Valid? | Why                                                |
| --------------- | -------------------------------------------------- | ---------------------------- | ------ | -------------------------------------------------- |
| Host            | Base hostname `example.test`                       | none                         | Yes    | No stage requires the sign-in transaction lifetime |
| Host            | Base hostname `example.test`                       | `soon`                       | No     | Sign-in uses its lifetime in every resolution mode |
| Static          | Static alias `springfield`                         | 0 seconds                    | No     | Sign-in uses its lifetime in every resolution mode |
| Host            | Base hostname `example..test`                      | 2 minutes                    | No     | A valid lifetime never makes up for an invalid one |
| Host            | Base hostname empty                                | none                         | No     | Present but empty is invalid                       |
| Host            | Base hostname `example.test`, cache lifetime empty | none                         | No     | An empty cache lifetime is not the default         |
| Host            | Base hostname `example.test`, static alias empty   | none                         | Yes    | An unused setting is ignored, even empty           |

## Valid system configuration

### Properties

SPEC-TENANT-020 and SPEC-CONFIG-003 use these definitions and properties:

- A base hostname is a hostname, as the glossary defines it. One label is enough: `localhost` is a valid base
  hostname, as local development's `springfield.localhost` needs. Letter case doesn't matter, because selecting a tenant
  alias ([tenant resolution's rules](../tenant_resolution/rules.md#selecting-a-tenant-alias)) ignores the base
  hostname's letter case.
- Every mode requires a known resolution mode and a configuration directory; host mode also requires a base
  hostname, and static mode a static alias. The cache lifetime is never required. Each required setting is one Select
  tenant needs to apply its mode's rule, and each used setting must be valid for that rule to select only hostname
  labels. So a started deployment never meets a request it has no rule to resolve, as [tenancy.md](tenancy.md)'s
  `servingDeploymentIsValid` assumes. Which settings a mode requires is a choice an operator would notice; it is kept
  free to change as resolution modes change.
- Static mode never needs a base hostname, and host mode never needs a static alias. A static alias set in host mode,
  or a base hostname set in static mode, is ignored, whatever its value, so it never makes system configuration
  invalid (SPEC-CONFIG-003). A setting left over from another resolution mode stays harmless, so changing mode never
  needs a cleanup first. An operator would notice this choice. It is kept free to change, so that a later version may
  refuse a setting left over from another resolution mode, to catch a mistyped or half-finished change of mode.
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
| Host            | empty                   | `example.test`      | none           | No     | An empty directory is set but invalid         |

## Cache lifetime

### Properties

SPEC-TENANT-027 follows from these properties:

- The cache lifetime is optional in every resolution mode.
- A cache lifetime that is set must be a positive duration: zero would cache nothing, and a negative or unreadable one
  has no meaning. System configuration with any other value is not valid. An operator would notice which values are
  refused; this is kept free to change because the accepted range may widen, for example to let 0 turn caching off.

### Named examples

The cache lifetime is independent of the resolution mode, so its examples take a configuration that is otherwise valid.

| Cache lifetime | Valid? | Why                                     |
| -------------- | ------ | --------------------------------------- |
| none           | Yes    | Not set, it is 30 minutes               |
| 30 minutes     | Yes    | The default, set                        |
| 1 second       | Yes    | Any positive duration                   |
| 0 seconds      | No     | A cached configuration would never last |
| −5 minutes     | No     | A duration must be positive             |
| `soon`         | No     | Not a duration                          |

## Sign-in transaction lifetime

### Properties

SPEC-CONFIG-007 follows from these properties, and SPEC-CONFIG-005 from these and those under
[what valid system configuration gives](#what-valid-system-configuration-gives):

- The sign-in transaction lifetime is optional in every resolution mode, and the same for every tenant.
- The default sign-in transaction lifetime is 10 minutes.
- A sign-in transaction lifetime that is set must be a positive duration no longer than the default sign-in transaction
  lifetime. System configuration with any other value is not valid. Configuration may shorten a sign-in transaction's
  life but never extend it, so no sign-in transaction stays open longer than the design was reviewed for.
- Users would notice the sign-in transaction lifetime: a user who takes longer than it at the identity provider is sent
  back to sign in again. It is kept free to change, not promised, because its value is tuning and its upper bound is a
  security choice that may move.

### Named examples

The sign-in transaction lifetime is independent of the resolution mode, so its examples take a configuration that is
otherwise valid.

| Sign-in transaction lifetime | Valid? | Why                                          |
| ---------------------------- | ------ | -------------------------------------------- |
| none                         | Yes    | Not set, it is 10 minutes                    |
| 10 minutes                   | Yes    | The default, set                             |
| 2 minutes                    | Yes    | Shorter than the default                     |
| 1 second                     | Yes    | Any positive duration up to the default      |
| 10 minutes 1 second          | No     | Never longer than the default, by any amount |
| 11 minutes                   | No     | Never longer than the default                |
| 0 seconds                    | No     | A sign-in transaction would never be live    |
| −1 minute                    | No     | A duration must be positive                  |
| `soon`                       | No     | Not a duration                               |
| empty                        | No     | Present but empty is invalid                 |

## What valid system configuration gives

### Properties

The configuration directory is given by its name only. Whether it is usable is decided for each request, as
[outcomes.md](../tenant_resolution/outcomes.md) decides it, so a directory that is missing at startup never stops a
deployment from starting, as SPEC-PIPE-002 in the [pipeline](../pipeline.md) requires.

SPEC-CONFIG-001 follows from these properties:

- Valid system configuration gives the stages after Validate system configuration its resolution mode, the name of its
  configuration directory, its cache lifetime and its sign-in transaction lifetime, and also its base hostname in host
  mode and its static alias in static mode.
- It gives no setting its resolution mode does not use: no static alias in host mode and no base hostname in static
  mode, whatever was set. A stage acts only on what it is given, so an unused setting never changes what a stage does.
  This keeps a leftover static alias from ever standing in for a host that selects no alias in host mode, so a
  request that names no tenant never gets the static tenant's configuration, which PREETS-TENANT-003 promises.

SPEC-CONFIG-002 follows from these properties:

- The cache lifetime given is the one the system configuration sets, or the default cache lifetime, 30 minutes, when
  it sets none. Setting 30 minutes and setting none give the same cache lifetime.
- Every cached configuration lasts the cache lifetime given, counted as
  [tenant resolution's rules](../tenant_resolution/rules.md#taking-tenant-configuration) count it.

SPEC-CONFIG-005 also follows from these properties:

- The sign-in transaction lifetime given is the one the system configuration sets, or the default sign-in transaction
  lifetime when it sets none. Setting 10 minutes and setting none give the same sign-in transaction lifetime.
- Every sign-in transaction lasts the sign-in transaction lifetime given, from the start that
  [sign-in's rules](../sign_in/rules.md#starting-a-sign-in-transaction) record.

### Named examples

Every example sets a configuration directory, which is given by its name.

| Resolution mode | Settings                                                  | Gives                                                              | Why                                    |
| --------------- | --------------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------- |
| Host            | Base hostname `example.test`, static alias `springfield`  | Host mode, base hostname `example.test`, cache lifetime 30 minutes | An unused static alias is not given    |
| Host            | Base hostname `example.test`, static alias `Spring field` | Host mode, base hostname `example.test`, cache lifetime 30 minutes | An unused invalid static alias neither |
| Static          | Static alias `springfield`, base hostname `example..test` | Static mode, static alias `springfield`, cache lifetime 30 minutes | An unused base hostname is not given   |
| Host            | Base hostname `example.test`, no cache lifetime           | Host mode, base hostname `example.test`, cache lifetime 30 minutes | The default cache lifetime             |
| Host            | Base hostname `example.test`, cache lifetime 30 minutes   | Host mode, base hostname `example.test`, cache lifetime 30 minutes | The same as setting none               |
| Host            | Base hostname `example.test`, cache lifetime 1 second     | Host mode, base hostname `example.test`, cache lifetime 1 second   | The cache lifetime set                 |
| Host            | Base hostname `Example.Test`                              | Host mode, base hostname `Example.Test`, cache lifetime 30 minutes | The base hostname is given as set      |

The last row gives the base hostname as it was set. Selecting a tenant alias ignores its letter case, as the
[named examples](../tenant_resolution/rules.md#named-examples) for a base hostname written `Example.Test` show.

Each example above sets no sign-in transaction lifetime, so each also gives 10 minutes. Whatever the other settings,
the sign-in transaction lifetime is given like this:

| Sign-in transaction lifetime | Gives      | Why                                      |
| ---------------------------- | ---------- | ---------------------------------------- |
| none                         | 10 minutes | The default sign-in transaction lifetime |
| 10 minutes                   | 10 minutes | The same as setting none                 |
| 2 minutes                    | 2 minutes  | The sign-in transaction lifetime set     |

### Behaves the same

SPEC-CONFIG-001: an unused setting changes nothing a later stage does. These requests end the same whether or not the
unused setting is set.

| Resolution mode | Settings                                                 | Request host             | Outcome                             |
| --------------- | -------------------------------------------------------- | ------------------------ | ----------------------------------- |
| Host            | Base hostname `example.test`, static alias `springfield` | `example.test`           | No alias selected: tenant not found |
| Host            | Base hostname `example.test`                             | `example.test`           | No alias selected: tenant not found |
| Static          | Static alias `springfield`, base hostname `example.test` | `riverside.example.test` | `springfield` selected              |
| Static          | Static alias `springfield`                               | `riverside.example.test` | `springfield` selected              |

## What invalid system configuration names

### Properties

SPEC-CONFIG-006 follows from these properties:

- The settings that make system configuration invalid are each required setting that is not set and each used setting
  that is invalid. A valid or unused setting is never named, whatever its value, so an operator is never sent to change
  a setting that needs no change.
- It names them all at once, not the first one found, so an operator fixes every setting in one change rather than one
  setting for each failed start, and the names never depend on the order the settings are checked in. An operator would
  notice this choice. It is kept free to change, not promised beyond what PREETS-OPS-010 asks, because a later setting
  may only be checked once another is valid.
- It names settings, as PREETS-OPS-010 asks of a failed start. Whether a setting's value appears beside its name is not
  decided here; PREETS-OPS-010 forbids a credential in that output.
- With no known resolution mode, no stage can apply its mode's rule, so the base hostname and the static alias are used
  by no stage and never named. Every setting that no resolution mode decides, such as the configuration directory and
  both lifetimes, is still named when invalid.

### Named examples

Each example sets only what its row names.

| Resolution mode | Configuration directory | Other settings                                                                                    | Names                                                       | Why                                    |
| --------------- | ----------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------- |
| Host            | named                   | Sign-in transaction lifetime 11 minutes                                                           | Base hostname, sign-in transaction lifetime                 | A missing setting and an invalid one   |
| Host            | named                   | Base hostname `example..test`, cache lifetime 0 seconds, sign-in transaction lifetime `soon`      | Base hostname, cache lifetime, sign-in transaction lifetime | Every invalid setting, not the first   |
| Host            | named                   | Base hostname `example.test`, static alias `Spring field`, sign-in transaction lifetime 0 seconds | Sign-in transaction lifetime                                | An unused setting is never named       |
| `subdomain`     | none                    | Base hostname `example..test`                                                                     | Resolution mode, configuration directory                    | No known mode uses the base hostname   |
| Static          | empty                   | Static alias `springfield`                                                                        | Configuration directory                                     | An empty directory is named as invalid |

## Limits

- **Rules, not models.** SPEC-TENANT-020, SPEC-TENANT-027 and SPEC-CONFIG-001 to 007 are properties and
  named examples, reviewed and not tool-checked, for tests of the code to derive from.
- **Assumed, not modeled:** a deployment keeps the system configuration it started with for its whole lifetime, so no
  two requests to one deployment see different system configuration.
- **Not covered:** settings for telemetry and the session store, and any setting that holds a credential; sign-in's
  settings other than the sign-in transaction lifetime; where settings come from, and whether a setting these rules do
  not list is refused; and, of what a deployment that fails to start reports (PREETS-OPS-010), anything beyond the settings
  invalid system configuration names.
