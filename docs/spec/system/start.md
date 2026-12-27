---
title: Process start
---

# Process start: the phase boundary between startup and request

This is the one file that joins the two phases. It opens the [startup result](../startup/result.md), the
[request environment](../request/environment.md), every contribution to the
[system configuration](../startup/system_configuration.md) mechanism ([logging's](../startup/logging.md),
[telemetry's](../startup/telemetry.md), [tenant resolution's](../tenant_resolution/settings.md),
[sign-in's](../sign_in/settings.md) and [the session store's](../startup/session_store.md)) and both pipelines, so it sees each phase and nothing under `startup/` or
`request/` sees the other. Both pipelines extend the one [pipeline vocabulary](../model/pipeline.md), so one `flow` runs
over both tables. It holds `builds`, which says when a startup result builds a request environment, the check
that a built environment is well-formed, a check that every startup result fits one, Receive request, the stage that joins the pipelines, the claims that
span both pipelines, and the stage table that says which stage uses which setting. A claim about the whole set of settings is here,
because a contribution checked alone sees only its own settings. Each claim's sentence is in the
[process start claims](../README.md#process-start-claims) and the
[system configuration claims](../startup/README.md#claim-map).

## Settings each stage requires and uses

Each stage that uses settings requires some settings of the
[system configuration](../startup/system_configuration.md#every-setting-a-stage-uses) and uses others, as each contribution
lists them in its stage table: [logging's](../startup/logging.md#the-stage-that-uses-them),
[telemetry's](../startup/telemetry.md#the-stage-that-uses-them),
[tenant resolution's](../tenant_resolution/settings.md#the-stages-that-use-them),
[sign-in's](../sign_in/settings.md#the-stages-that-use-it) and
[the session store's](../startup/session_store.md#the-stages-that-use-them). Start logging and Start telemetry come before
Validate system configuration, and every other such stage after it. This file opens every contribution, so it is where the
hand-over between them and the stages is checked. Here the table hangs off the stages of both pipelines, Receive request's included.
Select tenant requires the resolution mode in every system configuration, and reads it even when it is not a known mode,
to tell that no mode's rule applies. Each contribution states its rules per setting, not per stage, so the checks below
compare two encodings of one design, and a wrong row in either breaks them.

Every command here runs with an explicit scope for each extension point: `13 Setting` for the thirteen settings the
contributions declare (the log level, runtime mode, telemetry switch, collector endpoint, collector headers, resolution
mode, base hostname, static alias, configuration directory, cache lifetime, sign-in transaction lifetime, session store
address and session store password), `5 Owner` for their five setting owners and `2 SystemConfiguration`, because SPEC-CONFIG-003, 013 and 015 compare system configurations in pairs: two that differ only in an unused setting, or only in the value of a
setting another depends on. One configuration cannot show either difference, and no check compares more than two. Values
are not one signature, so each value type gets the 2 atoms of `for 2`. `2 ExternalService` covers the
session store and the collector, the two services the contributions declare. `Start`,
`Result` and `Environment` take the 2 atoms of `for 2`: a bridge relates one result with one environment, and a witness
that every result builds an environment needs a result for each of the two configurations. Every signature of both
pipelines is `one`, so the pipeline checks are exhaustive at any scope and the scope only sizes the settings and
configurations.

```alloy
module system/start
open model/pipeline
open startup/system_configuration
open startup/result
open startup/pipeline as startPipeline
open request/pipeline as requestPipeline
open request/environment
open tenant_resolution/settings
open sign_in/settings
open startup/session_store
open startup/telemetry
open startup/logging

-- Receive request hands a started deployment to the request phase as a raw request; it belongs to neither pipeline
one sig ReceiveRequest extends Stage {} { needs = startPipeline/StartedDeployment and gives = requestPipeline/RawRequest }

fun stageRequires[c: SystemConfiguration, st: Stage]: set Setting {
  (st in SelectTenant + CheckTenantFiles => Mode + (resolutionMode[c] = StaticMode => StaticAlias else none) else none)
    + ((st = SelectTenant and resolutionMode[c] = HostMode) => BaseHostname else none)
    + (st in TakeTenantConfiguration + CheckTenantFiles => ConfigurationDirectory else none)
    + (st in sessionStoreStages => SessionStoreAddress else none)
    + ((st = StartTelemetry and telemetryOn[c]) => CollectorEndpoint else none)
}

fun stageUses[c: SystemConfiguration, st: Stage]: set Setting {
  stageRequires[c, st]
    + (st = StartLogging => LogLevel + RuntimeMode else none)
    + (st = TakeTenantConfiguration => CacheLifetime else none)
    + ((st in sessionStoreStages and some c.given[SessionStoreAddress]) => SessionStorePassword else none)
    + (st = ConsumeSignInTransaction => SignInTransactionLifetime else none)
    + (st = StartTelemetry => TelemetrySwitch + ((telemetryOn[c] and some c.given[CollectorEndpoint]) => CollectorHeaders else none) else none)
}

fun sessionStoreStages: set Stage {
  CheckSessionStore + AdmitSession + MatchSignInTransaction + ConsumeSignInTransaction + EstablishSession
}

fun usedByAStage[c: SystemConfiguration]: set Setting {
  { s: Setting | some st: Stage | s in stageUses[c, st] }
}

-- each setting a stage requires that is unset, and each setting a stage uses that is invalid
fun atFault[c: SystemConfiguration]: set Setting {
  { s: Setting | some st: Stage | s in stageRequires[c, st] and c.state[s] = SettingUnset }
    + { s: Setting | some st: Stage | s in stageUses[c, st] and c.state[s] = SettingInvalid }
}

pred differOnlyInUnused[c, d: SystemConfiguration] {
  resolutionMode[c] = resolutionMode[d]
  c.given[TelemetrySwitch] = d.given[TelemetrySwitch]
  all s: usedByAStage[c] | c.state[s] = d.state[s]
}
```

Every contribution keeps to the rules the producer's own checks of SPEC-CONFIG-015 assume: a setting is required or
used according to the values of the settings it depends on alone, and while one of them gives no value it is neither.
A contribution whose rule read another setting, or named the base hostname while the resolution mode is unknown, fails
this check.

```alloy
-- SPEC-CONFIG-015
check contributionsKeepToTheProducer { keepsToTheProducer } for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

SPEC-CONFIG-013: every setting depends only on settings with its own setting owner, and is required or used according to
their values alone. Only this file opens every contribution, so only here can a setting that depends on another
setting owner's setting be seen. A base hostname required because of the session store password fails this check,
whether or not its contribution lists the password among the settings it depends on. Keeping each setting owner's
settings to itself lets each be read, and changed, without another's: changing a session store setting never makes a
tenant resolution setting needed. An operator would notice this choice. It is kept free to change, so that a later rule
may make one setting owner's setting needed because of another's, such as a session store password required only when
sign-in's transaction lifetime is set.

```alloy
-- SPEC-CONFIG-013
check settingsFollowOnlyTheirOwnOwner {
  all s: Setting | s.dependsOn.owner in s.owner
  followsWhatItDependsOn
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService

-- SPEC-CONFIG-013
run aDependencyDecidesWhetherRequired {
  some c, d: SystemConfiguration, s: Setting | some s.dependsOn and s in c.required and s not in d.required
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

Valid system configuration leaves no stage without a setting it requires or with an invalid setting it uses, and gives
every stage each setting it uses.

```alloy
-- SPEC-CONFIG-004
check everyStageGetsItsSettings {
  all c: SystemConfiguration, st: Stage | valid[c] implies {
    all s: stageRequires[c, st] | c.state[s] != SettingUnset
    all s: stageUses[c, st] | c.state[s] != SettingInvalid
    all s: stageUses[c, st] | some c.given[s] or (c.state[s] = SettingUnset and no s.default)
  }
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

Two system configurations that differ only in settings no stage uses are both valid or both invalid, and name the same
settings. What is named is read from this table: each setting a stage requires that is unset, and each setting a stage
uses that is invalid.

```alloy
-- SPEC-CONFIG-003
check unusedSettingNeverMakesInvalid {
  all c, d: SystemConfiguration | differOnlyInUnused[c, d] implies (valid[c] iff valid[d])
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

SPEC-CONFIG-015: what is named is read from the stage table, as above. With no known resolution mode, no stage can apply
its mode's rule, so the base hostname and the static alias are used by no stage and never named. Every setting that no
resolution mode decides, such as the configuration directory, both lifetimes, the session store settings and, with
telemetry on, telemetry's settings, is still named when invalid. This claim is about the whole set of settings, so it is
held here and not in tenant resolution's contribution, which sees only its own settings.

```alloy
-- SPEC-CONFIG-015
check namesReadFromTheStageTable {
  all c: SystemConfiguration | named[c] = atFault[c]
  all c, d: SystemConfiguration | differOnlyInUnused[c, d] implies named[c] = named[d]
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

A start acts on every setting, whichever contribution holds it. The [startup result](../startup/result.md) checks what a
start names and when it completes for the settings that file opens, and only this file opens them all. The check reads
each setting's state against the stage table, not what the mechanism names. A start that stopped on an invalid base
hostname and named nothing fails the first line, and one that completed, or blamed another part, with an invalid log
level fails the second. A start that stopped on settings that are all valid fails the first line too.

```alloy
-- SPEC-CONFIG-015, SPEC-CONFIG-019, SPEC-PIPE-001, SPEC-START-030, SPEC-START-025
check everyStartActsOnEverySetting {
  all s: Start | outcome[s] = InvalidSystemConfiguration implies
    (some namedSettings[s] and namedSettings[s] = atFault[s.configuration])
  all s: Start | outcome[s] in Completed + TenantFileFailed + AnotherPartFailed implies no atFault[s.configuration]
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

SPEC-CONFIG-020: system configuration gives only settings some stage uses. A stage could act on a setting it was given, so
a leftover one, such as a static alias in host mode, stays without effect because no stage gets it. The check reads
invalid system configuration too, because Start telemetry takes its settings before the rest is judged. That it
gives every setting a stage uses is checked under SPEC-CONFIG-004 above.

```alloy
-- SPEC-CONFIG-020
check unusedSettingIsNeverGiven {
  all c: SystemConfiguration | c.given.univ in usedByAStage[c]
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

## The environment variables

A deployment's settings reach it as environment variables, and this table is the one place that lists them. Its order
follows the stages that use them, logging's and telemetry's first, and it is the order in which a failed start names
settings that make system configuration invalid
([what invalid system configuration names](../startup/system_configuration.md#what-invalid-system-configuration-names)).
The written form of each variable is a short statement of its value rules, which the linked section states in full. Every
variable follows the shared rules of [how settings are written](../startup/system_configuration.md#how-settings-are-written).

| Variable                       | Setting                      | Owner             | Required or used                                                           | Written form                                                                       | Value rules                                                                               |
| ------------------------------ | ---------------------------- | ----------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `LOG_LEVEL`                    | Log level                    | Logging           | Optional, used in every system configuration; Info when unset              | `All`, `Fatal`, `Error`, `Warn`, `Info`, `Debug`, `Trace` or `None`                | [Value rules](../startup/logging.md#value-rules)                                          |
| `NODE_ENV`                     | Runtime mode                 | Logging           | Optional, used in every system configuration; JSON output when unset       | `development`, `production` or `test`, lower case only                             | [Value rules](../startup/logging.md#value-rules)                                          |
| `OTEL_SDK_DISABLED`            | Telemetry switch             | Telemetry         | Optional, used in every system configuration; telemetry on when unset      | `true` turns telemetry off, `false` leaves it on                                   | [Value rules](../startup/telemetry.md#value-rules)                                        |
| `OTEL_EXPORTER_OTLP_ENDPOINT`  | Collector endpoint           | Telemetry         | Required and used with telemetry on                                        | An `http://` or `https://` URL, with no query string or fragment that is not empty | [Value rules](../startup/telemetry.md#value-rules)                                        |
| `OTEL_EXPORTER_OTLP_HEADERS`   | Collector headers            | Telemetry         | Optional, used with telemetry on once the collector endpoint gives a value | `name=value,name=value`, with values percent-encoded                               | [Value rules](../startup/telemetry.md#value-rules)                                        |
| `TENANT_RESOLUTION`            | Resolution mode              | Tenant resolution | Required in every system configuration                                     | `host` or `static`, lower case only                                                | [Valid system configuration](../tenant_resolution/settings.md#valid-system-configuration) |
| `BASE_HOSTNAME`                | Base hostname                | Tenant resolution | Required and used in host mode only                                        | A hostname of at most 253 characters, not made only of digit labels                | [Valid system configuration](../tenant_resolution/settings.md#valid-system-configuration) |
| `TENANT_STATIC_ALIAS`          | Static alias                 | Tenant resolution | Required and used in static mode only                                      | A tenant alias                                                                     | [Valid system configuration](../tenant_resolution/settings.md#valid-system-configuration) |
| `TENANT_CONFIG_DIR`            | Configuration directory      | Tenant resolution | Required in every system configuration                                     | An absolute path; one that does not exist is still valid                           | [Valid system configuration](../tenant_resolution/settings.md#valid-system-configuration) |
| `TENANT_CONFIG_CACHE_LIFETIME` | Cache lifetime               | Tenant resolution | Optional, used in every system configuration; 30 minutes when unset        | A duration, with no upper bound                                                    | [Cache lifetime](../tenant_resolution/settings.md#cache-lifetime)                         |
| `SIGN_IN_TRANSACTION_LIFETIME` | Sign-in transaction lifetime | Sign-in           | Optional, used in every system configuration; 10 minutes when unset        | A duration, 10 minutes at most                                                     | [Sign-in transaction lifetime](../sign_in/settings.md#sign-in-transaction-lifetime)       |
| `REDIS_URL`                    | Session store address        | Session store     | Required in every system configuration                                     | `rediss://host[:port]`, which is TLS, or `redis://host[:port]` to a loopback host  | [Value rules](../startup/session_store.md#value-rules)                                    |
| `REDIS_PASSWORD`               | Session store password       | Session store     | Optional, used once the session store address gives a value                | Any non-empty text, used exactly as given                                          | [Value rules](../startup/session_store.md#value-rules)                                    |

The service name is not a setting: the application sets its own.

## What each built environment holds

Each bridge claim takes a startup result and an environment it builds, and concludes what a request reads of that
environment, so a bridge claim fails when a consumer forgot to require what it takes, or accepts a value the system
configuration never gives it. Each cites the claim for the setting it bridges: SPEC-CONFIG-011 for the resolution mode,
whose rule is in [tenant resolution's settings](../tenant_resolution/settings.md#the-settings-in-the-model),
SPEC-CONFIG-002 for the cache lifetime and SPEC-CONFIG-005 for the sign-in transaction lifetime, whose claims this is
the given half of, and SPEC-CONFIG-004 for every other consumer need.

The bridges citing SPEC-CONFIG-004 conclude a given value; [Limits](#limits) says how that follows from SPEC-CONFIG-004.

A startup result builds a request environment when the environment holds exactly what the result's valid system
configuration gives: the same resolution mode, base hostname, static alias, configuration directory, cache lifetime and
sign-in transaction lifetime, and a session store when the configuration gives a session store address. Every value type
a request reads is one signature the request environment declares and the settings' contributions use, so equality of
given values and environment parts is the whole of `builds`. The collector is a part `builds` does not relate: a started
deployment has one exactly when telemetry is on, and no request reads it, so the environment does not require it and an
environment is built with telemetry on or off. A deployment whose telemetry was on and not ready gives no result
(SPEC-START-019), so it builds none.

```alloy
pred holdsWhatIsGiven[r: Result, mode, base, alias, directory, cache, signIn, store: set univ] {
  mode = givenValue[r, Mode]
  base = givenValue[r, BaseHostname]
  alias = givenValue[r, StaticAlias]
  directory = givenValue[r, ConfigurationDirectory]
  cache = givenValue[r, CacheLifetime]
  signIn = givenValue[r, SignInTransactionLifetime]
  (some store) iff (some givenValue[r, SessionStoreAddress])
}

pred builds[r: Result, e: Environment] {
  holdsWhatIsGiven[r, e.mode, e.baseHostname, e.staticAlias, e.configurationDirectory, e.cacheLifetime,
    e.signInTransactionLifetime, e.sessionStore]
}
```

Every result builds an environment, so no bridge below passes only because some result builds none. For each result, the
check takes from what it gives the values that fit each part of an environment, and holds that they make up one the result
builds. A mapping that added a condition some result does not meet, or put a value in a part it does not fit, fails it. It
speaks of the values and not of an environment atom, because a scope is an upper bound: a world with no environment in it
would look like a result that builds none.

```alloy
-- SPEC-CONFIG-002, SPEC-CONFIG-004, SPEC-CONFIG-005, SPEC-CONFIG-011
check everyResultFitsAnEnvironment {
  all r: Result | holdsWhatIsGiven[r, givenValue[r, Mode] & ResolutionMode, givenValue[r, BaseHostname] & Hostname,
    givenValue[r, StaticAlias] & TenantAlias, givenValue[r, ConfigurationDirectory] & DirectoryName,
    givenValue[r, CacheLifetime] & CacheLifetimeValue,
    givenValue[r, SignInTransactionLifetime] & SignInTransactionLifetimeValue, givenValue[r, SessionStoreAddress]]
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

Every environment a result builds is well-formed. A well-formed environment is what the request phase's claims assume, so a
request phase claim never rests on an environment no start builds. Being well-formed is the conjunction of what the
bridges below conclude, a setting at a time, plus the other resolution mode's setting never being given
(SPEC-CONFIG-020), so this check cites them and SPEC-CONFIG-020.

```alloy
-- SPEC-CONFIG-020, SPEC-CONFIG-002, SPEC-CONFIG-004, SPEC-CONFIG-005, SPEC-CONFIG-011
check everyBuiltEnvironmentIsWellFormed {
  all r: Result, e: Environment | builds[r, e] implies wellFormed[e]
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

Valid system configuration is the hand-over from Validate system configuration to Select tenant. The resolution mode and
the setting that mode's rule applies are what Select tenant takes from it: a known resolution mode, and a base hostname
in host mode or a static alias in static mode.

```alloy
-- SPEC-CONFIG-011
check everyBuiltEnvironmentHasItsModeSettings {
  all r: Result, e: Environment | builds[r, e] implies {
    some e.mode
    e.mode = HostMode implies some e.baseHostname
    e.mode = StaticMode implies some e.staticAlias
  }
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService

-- SPEC-CONFIG-004
check everyBuiltEnvironmentHasConfigurationDirectory {
  all r: Result, e: Environment | builds[r, e] implies some e.configurationDirectory
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService

-- SPEC-CONFIG-002
check everyBuiltEnvironmentHasCacheLifetime {
  all r: Result, e: Environment | builds[r, e] implies some e.cacheLifetime
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService

-- SPEC-CONFIG-005
check everyBuiltEnvironmentHasSignInTransactionLifetime {
  all r: Result, e: Environment | builds[r, e] implies some e.signInTransactionLifetime
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService

-- SPEC-CONFIG-004
check everyBuiltEnvironmentHasSessionStore {
  all r: Result, e: Environment | builds[r, e] implies some e.sessionStore
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

## The pipelines joined

The startup pipeline gives a started deployment, and the request pipeline's root evidence is the raw request, so a
request is received only when a deployment started. The hand-over is one stage, Receive request, declared above: it needs
a started deployment and gives a raw request, and it is held here because it belongs to neither phase. The one `flow` over
both tables and that stage is the joined flow.

| Stage           | Needs              | Gives       | Fails with |
| --------------- | ------------------ | ----------- | ---------- |
| Receive request | Started deployment | Raw request | none       |

SPEC-PIPE-001: the first line holds that no stage of the joined flow, Receive request included, gives valid system
configuration but Validate system configuration. The second line holds that a handler accepts nothing a started
deployment does not lead to, so a handler that accepts valid system configuration, or a started deployment itself, fails
it. In the third line, `Evidence - Stage.gives` is every root evidence of the joined flow, the evidence no stage gives,
and `flow - (Evidence -> ValidSystemConfiguration)` removes every step into valid system configuration, so what it still
reaches from a root, the root included, is reachable without validating it, and no handler may accept any of it. That no
handler accepts anything reachable without a started deployment is checked for SPEC-PIPE-005 below, and SPEC-PIPE-001
rests on it too. The [startup pipeline](../startup/pipeline.md) holds the check that a started deployment itself is not
reachable without valid system configuration.

```alloy
-- SPEC-PIPE-001
assert servedOnlyAfterValidation {
  gives.(startPipeline/ValidSystemConfiguration) = startPipeline/ValidateSystemConfiguration
  all h: Handler | h.accepts in startPipeline/StartedDeployment.^flow
  all h: Handler | h.accepts not in (Evidence - Stage.gives).*(flow - (Evidence -> startPipeline/ValidSystemConfiguration))
}
-- SPEC-PIPE-001
check servedOnlyAfterValidation for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

SPEC-PIPE-005: no handler accepts evidence reachable without a started deployment, a session store answer, telemetry
ready or the tenant files checked. The first line of each holds that no stage of the joined flow but the stage named gives that evidence. The second
line of the first check holds that Receive request alone gives the raw request, so a stage that handed one out without a
started deployment fails it. A
handler that took a request from a container whose session store never answered would fail every
request in a session, and one from a container whose collector never accepted its telemetry would serve unobserved from
its first request. The [startup pipeline](../startup/pipeline.md#claims) holds the same of a started deployment itself.

```alloy
-- SPEC-PIPE-001, SPEC-PIPE-005
assert servedOnlyAfterACompletedStart {
  gives.(startPipeline/StartedDeployment) = startPipeline/StartDeployment
  gives.(requestPipeline/RawRequest) = ReceiveRequest
  all h: Handler | h.accepts not in (Evidence - Stage.gives).*(flow - (Evidence -> startPipeline/StartedDeployment))
}
-- SPEC-PIPE-001, SPEC-PIPE-005
check servedOnlyAfterACompletedStart for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService

-- SPEC-PIPE-005
assert servedOnlyAfterSessionStoreAnswered {
  gives.(startPipeline/SessionStoreAnswered) = startPipeline/CheckSessionStore
  all h: Handler | h.accepts not in (Evidence - Stage.gives).*(flow - (Evidence -> startPipeline/SessionStoreAnswered))
}
-- SPEC-PIPE-005
check servedOnlyAfterSessionStoreAnswered for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService

-- SPEC-PIPE-005
assert servedOnlyAfterTelemetryReady {
  gives.(startPipeline/TelemetryReady) = startPipeline/CheckCollector
  all h: Handler | h.accepts not in (Evidence - Stage.gives).*(flow - (Evidence -> startPipeline/TelemetryReady))
}
-- SPEC-PIPE-005
check servedOnlyAfterTelemetryReady for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService

-- SPEC-PIPE-005, SPEC-START-026
assert servedOnlyAfterTenantFilesChecked {
  gives.(startPipeline/TenantFilesChecked) = startPipeline/CheckTenantFiles
  all h: Handler | h.accepts not in (Evidence - Stage.gives).*(flow - (Evidence -> startPipeline/TenantFilesChecked))
}
-- SPEC-PIPE-005, SPEC-START-026
check servedOnlyAfterTenantFilesChecked for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

SPEC-PIPE-002: a started deployment is not reachable from a selected alias or anything after it, so no stage that needs anything tenant
resolution gives is on the way to it. A stage that gives a started deployment from a selected alias fails the check,
because starting would then wait on a request.

```alloy
-- SPEC-PIPE-002
assert startNeedsNoTenant { startPipeline/StartedDeployment not in requestPipeline/SelectedAlias.*flow }
-- SPEC-PIPE-002
check startNeedsNoTenant for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

## Named examples

These examples combine more than one setting owner's settings, so they sit here, where every setting owner's settings meet. Each
setting owner's own examples are in its contribution, and the rules they illustrate in the
[system configuration](../startup/system_configuration.md).

SPEC-CONFIG-004: each example sets a valid configuration directory, session store address and collector endpoint, leaves
the telemetry switch unset, and changes only what its row names.

| Resolution mode | Other settings                                                      | Sign-in transaction lifetime | Valid? | Why                                                |
| --------------- | ------------------------------------------------------------------- | ---------------------------- | ------ | -------------------------------------------------- |
| Host            | Base hostname `example.test`                                        | none                         | Yes    | No stage requires the sign-in transaction lifetime |
| Host            | Base hostname `example.test`                                        | `soon`                       | No     | Sign-in uses its lifetime in every resolution mode |
| Static          | Static alias `springfield`                                          | 0 seconds                    | No     | Sign-in uses its lifetime in every resolution mode |
| Host            | Base hostname `example..test`                                       | 2 minutes                    | No     | A valid lifetime never makes up for an invalid one |
| Host            | Base hostname empty                                                 | none                         | No     | Present but empty is invalid                       |
| Host            | Base hostname `example.test`, cache lifetime empty                  | none                         | No     | An empty cache lifetime is not the default         |
| Host            | Base hostname `example.test`, static alias empty                    | none                         | Yes    | An unused setting is ignored, even empty           |
| Host            | Base hostname `example.test`, session store password empty          | none                         | No     | A password that is set must not be empty           |
| Static          | Static alias `springfield`, collector endpoint unset                | none                         | No     | Telemetry is on and needs its collector            |
| Static          | Static alias `springfield`, telemetry off, collector endpoint unset | none                         | Yes    | With telemetry off, no stage needs the collector   |
| Static          | Static alias `springfield`, collector headers empty                 | none                         | No     | Headers that are set must not be empty             |

SPEC-CONFIG-015: each example sets a valid session store address and collector endpoint, and otherwise only what its
row names.

| Resolution mode | Configuration directory | Other settings                                                                                    | Names                                                       | Why                                          |
| --------------- | ----------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------- |
| Host            | named                   | Sign-in transaction lifetime 11 minutes                                                           | Base hostname, sign-in transaction lifetime                 | A missing setting and an invalid one         |
| Host            | named                   | Base hostname `example..test`, cache lifetime 0 seconds, sign-in transaction lifetime `soon`      | Base hostname, cache lifetime, sign-in transaction lifetime | Every invalid setting, not the first         |
| Host            | named                   | Base hostname `example.test`, static alias `Spring field`, sign-in transaction lifetime 0 seconds | Sign-in transaction lifetime                                | An unused setting is never named             |
| `subdomain`     | none                    | Base hostname `example..test`                                                                     | Resolution mode, configuration directory                    | No known mode uses the base hostname         |
| Static          | empty                   | Static alias `springfield`                                                                        | Configuration directory                                     | An empty directory is named as invalid       |
| Host            | named                   | Base hostname `example..test`, collector endpoint `collector.example.test:4318`                   | Collector endpoint, base hostname                           | Telemetry's settings are named too           |
| Host            | named                   | Base hostname `example..test`, telemetry switch `maybe`, collector endpoint unset                 | Telemetry switch, base hostname                             | An invalid switch never names the endpoint   |
| Host            | named                   | Base hostname `example..test`, log level `bogus`                                                  | Log level, base hostname                                    | A logging setting is named like any other    |
| Host            | named                   | Base hostname `example.test`, runtime mode empty, telemetry switch `maybe`                        | Runtime mode, telemetry switch                              | Named at once, though telemetry cannot start |

SPEC-CONFIG-016: each example shows what is named and the values that never appear beside it. Each example is otherwise
valid.

| Settings                                                             | Names                        | Never carries                                                                    | Why                                         |
| -------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------- |
| Session store address `rediss://user:secret@store.example.test`      | Session store address        | `user:secret@store.example.test`                                                 | An invalid value can hold a credential      |
| Session store password empty                                         | Session store password       | Any value                                                                        | A credential setting's value is never shown |
| Session store password `secret`, sign-in transaction lifetime `soon` | Sign-in transaction lifetime | `soon`, `secret`                                                                 | No value at all, invalid or valid           |
| Base hostname `example..test`                                        | Base hostname                | `example..test`                                                                  | Not even a value that holds no credential   |
| Collector endpoint `https://user:secret@collector.example.test`      | Collector endpoint           | `https://user:secret@collector.example.test`, `collector.example.test`, `secret` | An invalid value can hold a credential      |
| Collector headers set, sign-in transaction lifetime `soon`           | Sign-in transaction lifetime | The headers, `soon`                                                              | No value at all, invalid or valid           |
| Log level `bogus`                                                    | Log level                    | `bogus`, in the process output and through telemetry                             | Not even where telemetry carries the name   |

SPEC-CONFIG-008: each example is otherwise valid. The start that has it fails later, when a stage asks the service, as
the [startup health checks](../startup/health_checks.md) say, or reads the directory, as the
[tenant file check](../startup/tenant_files.md) says. One can serve instead: a session store that asks for no password
may accept the one it is given.

| Setting                                             | What it names                          | Valid? | Why                                            |
| --------------------------------------------------- | -------------------------------------- | ------ | ---------------------------------------------- |
| Session store address `rediss://store.example.test` | The session store does not answer      | Yes    | Whether a service answers is not a value       |
| Session store password set                          | The session store refuses the password | Yes    | A refused password is the service's answer     |
| Session store password set                          | The session store asks for no password | Yes    | An unneeded password is still a value          |
| Configuration directory named                       | The directory does not exist           | Yes    | Whether the directory is usable is not a value |
| Collector endpoint valid                            | The collector does not answer          | Yes    | Whether a service answers is not a value       |
| Collector headers set                               | The collector refuses the headers      | Yes    | A refused header is the collector's answer     |

## Witnesses

Two different system configurations that differ only in an unused setting exist, so the checks of SPEC-CONFIG-003 and 015 that assume it are not vacuous.

```alloy
-- SPEC-CONFIG-003, SPEC-CONFIG-004, SPEC-CONFIG-015
run twoConfigurationsDifferOnlyInUnused {
  some disj c, d: SystemConfiguration | differOnlyInUnused[c, d] and c.state != d.state and valid[c]
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

A result in each known resolution mode builds an environment. Each run finds one world in which every result does;
`everyResultFitsAnEnvironment` holds that every result can.

```alloy
-- SPEC-CONFIG-002, SPEC-CONFIG-004, SPEC-CONFIG-005, SPEC-CONFIG-011
run everyResultBuildsAnEnvironmentInHostMode {
  (some r: Result | resolutionMode[startedWith[r]] = HostMode)
  all r: Result | some e: Environment | builds[r, e]
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService

-- SPEC-CONFIG-002, SPEC-CONFIG-004, SPEC-CONFIG-005, SPEC-CONFIG-011
run everyResultBuildsAnEnvironmentInStaticMode {
  (some r: Result | resolutionMode[startedWith[r]] = StaticMode)
  all r: Result | some e: Environment | builds[r, e]
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

With every contribution open, one start still fails on its system configuration and another on a service, so the two are
told apart (SPEC-CONFIG-008).

```alloy
-- SPEC-CONFIG-015, SPEC-CONFIG-019
run aStartFailsOnInvalidSystemConfiguration {
  some s: Start | outcome[s] = InvalidSystemConfiguration
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService

-- SPEC-START-030
run aStartFailsOnAnotherPartOfTheStart {
  some s: Start | outcome[s] = AnotherPartFailed
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService

-- SPEC-START-019, SPEC-START-021, SPEC-START-006
run aStartFailsOnAService {
  some s: Start | outcome[s] = ServiceDidNotAnswer
} for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

A request is received after a deployment starts, from system configuration through to every handler, so the checks of
SPEC-PIPE-001, SPEC-PIPE-002 and SPEC-PIPE-005 are not true of a joined flow that reaches no handler.

```alloy
-- SPEC-PIPE-001, SPEC-PIPE-002, SPEC-PIPE-005
run everyHandlerReachableThroughReceiveRequest { all h: Handler | h.accepts in startPipeline/GivenSystemConfiguration.^flow } for 2 but 13 Setting, 5 Owner, 2 SystemConfiguration, 2 ExternalService
```

## Limits

- **A given value follows from the mechanism.** The bridges citing SPEC-CONFIG-004 for the configuration directory and
  the session store, and the third line of `everyStageGetsItsSettings`, conclude that a stage is given a value.
  That follows from SPEC-CONFIG-004 and the mechanism's `givenIsWhatUsedSettingsHold`: a used valid setting gives a
  value.
- **The session store password and the collector headers need no bridge.** Each is optional with no default, so no
  stage takes it as given, and when it is used, set and valid the mechanism gives it; telemetry's own file checks the
  headers half of SPEC-TELEMETRY-006.
- **Not covered:** which settings each handler reads.
- **One started deployment.** The model has no container, so the checks of SPEC-PIPE-005 take the started deployment
  behind a request to be that of the container that receives it.
- **The logging settings need no bridge.** No request claim reads them, and that Start logging is the stage they reach
  is this file's stage table, reviewed against logging's, as for Start telemetry below.
- **SPEC-CONFIG-020 and Start logging.** `unusedSettingIsNeverGiven` holds that system configuration gives no
  unused setting, and a stage acts only on what it is given. Start logging reads its settings as written instead;
  that it reads only the log level and the runtime mode is its row of the stage table, reviewed and not checked.
- **The collector endpoint needs no bridge here.** Telemetry's own check of SPEC-TELEMETRY-006 holds that valid system
  configuration with telemetry on gives it, since no other setting owner's setting bears on it. That Start telemetry is
  the stage it reaches is this file's stage table, reviewed against telemetry's: no check here fails if Start
  telemetry's row is moved to another stage, since every check reads the settings the table names, not which stage names
  them.
- **Startup stages and SPEC-PIPE-002.** For the stages of the startup pipeline, SPEC-PIPE-002 is held by the dependency
  rule, reviewed and not checked: no file under `startup/` opens a request file, so no startup stage can need what
  tenant resolution gives. The check here catches a cross-phase stage the phase boundary declares.
