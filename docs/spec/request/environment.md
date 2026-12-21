---
title: Request environment
---

# Request environment: what every request assumes

This file declares the environment every request runs in: what a started deployment holds that a request reads and never
changes. A request reads the resolution mode and the setting its rule applies, the configuration directory, the cache
lifetime, the sign-in transaction lifetime, the session store and telemetry's collector. The request phase owns this
environment because the request phase is what assumes it. How a start builds one is the [boundary](../system/start.md)'s
claim, which opens this file and the startup result, so no file under `request/` opens a file under `startup/`.

The environment is a signature and a predicate, `wellFormed`, never a fact. A claim of the request phase takes
`wellFormed[e]` in its antecedent, so a claim is never true only because the model forbids an environment it dislikes.
A witness shows some environment is well-formed.

Each setting's contribution, such as [tenant resolution's settings](../tenant_resolution/settings.md), uses the value
types declared here for the values its settings hold, so what a start gives and what a request reads are the same atoms.
The claims about the settings' values are in the [startup claims](../startup/README.md#claim-map); the
[request README](README.md#claim-map) says which claims assume a well-formed environment.

## What the model holds

An environment holds, as parts, the resolution mode, the base hostname and the static alias, the name of the
configuration directory, the cache lifetime, the sign-in transaction lifetime, the session store and the collector.
Each part is `lone` so that an environment that lacks a part is a value the model can draw. The session store and the
collector are abstract parts: a request reaches them, and no value of theirs matters here.

```alloy
module request/environment

abstract sig ResolutionMode {}
one sig HostMode, StaticMode extends ResolutionMode {}

sig TenantAlias {}
sig Hostname {}
sig DirectoryName {}
sig CacheLifetimeValue {}
sig SignInTransactionLifetimeValue {}
sig SessionStore {}
sig Collector {}

sig Environment {
  mode: lone ResolutionMode,
  baseHostname: lone Hostname,
  staticAlias: lone TenantAlias,
  configurationDirectory: lone DirectoryName,
  cacheLifetime: lone CacheLifetimeValue,
  signInTransactionLifetime: lone SignInTransactionLifetimeValue,
  sessionStore: lone SessionStore,
  collector: lone Collector
}
```

An environment is well-formed when a request has what it needs: a known resolution mode with the one setting its rule
applies and not the other, a configuration directory, a cache lifetime, a sign-in transaction lifetime and a session
store. The collector is not required: a deployment whose telemetry failed to start still serves, as
[Limits](#limits) says.

```alloy
pred wellFormed[e: Environment] {
  some e.mode
  e.mode = HostMode implies (some e.baseHostname and no e.staticAlias)
  e.mode = StaticMode implies (some e.staticAlias and no e.baseHostname)
  some e.configurationDirectory
  some e.cacheLifetime
  some e.signInTransactionLifetime
  some e.sessionStore
}
```

## Witnesses

A well-formed environment exists in each resolution mode, and one with no collector exists, so no claim that assumes a
well-formed environment is true only because none exists.

```alloy
run someEnvironmentIsWellFormed { some e: Environment | wellFormed[e] } for 3
run wellFormedInHostMode { some e: Environment | wellFormed[e] and e.mode = HostMode } for 3
run wellFormedInStaticMode { some e: Environment | wellFormed[e] and e.mode = StaticMode } for 3
run wellFormedWithoutCollector { some e: Environment | wellFormed[e] and no e.collector } for 3
```

## Limits

- **Exhaustive within scope.** Every check that opens this file states its scope; every witness here runs for 3.
- **Not decided:** what needs started telemetry. The collector is `lone`, so an environment with none is well-formed and
  a deployment whose telemetry failed to start serves, as the
  [startup pipeline's limits](../startup/pipeline.md#limits) say.
- **Not modeled:** that the session store answers. A well-formed environment has a session store; whether it answers
  when the deployment starts is held open in the [startup pipeline's limits](../startup/pipeline.md#limits).
- **Assumed, not modeled:** an environment never changes while the deployment serves, so no two requests to one
  deployment see different environments.
