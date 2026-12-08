# Tenant configuration cache: does every request get one current configuration of its own tenant?

Requests run at the same time as each other and as operators editing tenant files. Each request takes its tenant
configuration from its own copy, then the configuration cache, then its tenant file. This file models those three
places over time and checks SPEC-TENANT-018 to 022, from the [claim map](README.md#claim-map), across every
interleaving within its bounds.

## What the model holds

The bounds are two tenant aliases, three requests, a cache lifetime of 2 ticks, a clock that stops at 6, and at most two
versions of each tenant file. Three requests are enough for one to write an old configuration into the cache, a second
to write the new one, and a third to read the cache afterwards. A clock that runs three cache lifetimes past the first
edit is enough for an entry to be written, expire and be written again.

Which alias a request selects is [rules.md](rules.md), and which outcome a request that finds no cached configuration
gets is [outcomes.md](outcomes.md). Here a request is given its selected alias, and a tenant file is good, holding one
version of its tenant configuration, or missing or broken. Broken stands for every file or directory failure in the
outcome table: none of them is ever cached, so the cache treats them alike. Which failure outcome a request ends with
is not this file's question.

A container holds nothing between requests, so containers are not modeled: a request's own copy lives as long as the
request, and the cache is the one thing containers share. Any request may run on any container.

```quint tenant-resolution/cache.qnt +=
module cache {
  pure val Aliases: Set[str] = Set("springfield", "riverside")
  pure val Requests: Set[int] = Set(1, 2, 3)
  pure val CacheLifetime: int = 2
  pure val LastTick: int = 6
  pure val LastVersion: int = 2

  type TenantConfiguration = { alias: str, version: int }
  type TenantFile = Missing | Broken | Good(int)
  type Copy = NoCopy | Holds(TenantConfiguration)
  type CachedConfiguration = { configuration: TenantConfiguration, readAt: int, cachedAt: int }
  type Owed = NothingOwed | Owes(CachedConfiguration)
  type Phase = Waiting | Running | Ended
```

The state is the clock, the tenant files, the configuration cache and whether it is available, and each request's
phase, selected alias and copy. A request that read its tenant file may still owe the cache a write, which it can make
at any later step, even after it ends, as a write that is not awaited would.

The last four variables observe and never steer: the configurations each request used, when it resolved, when each
configuration stopped being its file's content, and the tenant file each failed request read.

```quint tenant-resolution/cache.qnt +=
  var now: int
  var tenantFiles: str -> TenantFile
  var configurationCache: str -> CachedConfiguration
  var cacheAvailable: bool
  var phase: int -> Phase
  var selectedAlias: int -> str
  var copy: int -> Copy
  var owedWrite: int -> Owed

  var used: int -> Set[TenantConfiguration]
  var resolvedAt: int -> int
  var supersededAt: TenantConfiguration -> int
  var failedOn: int -> TenantFile

  action init = all {
    now' = 0,
    tenantFiles' = Aliases.mapBy(_ => Good(1)),
    configurationCache' = Map(),
    cacheAvailable' = true,
    phase' = Requests.mapBy(_ => Waiting),
    selectedAlias' = Requests.mapBy(_ => ""),
    copy' = Requests.mapBy(_ => NoCopy),
    owedWrite' = Requests.mapBy(_ => NothingOwed),
    used' = Requests.mapBy(_ => Set()),
    resolvedAt' = Requests.mapBy(_ => -1),
    supersededAt' = Map(),
    failedOn' = Map(),
  }
```

## Requests

A request starts with its selected alias and no copy.

```quint tenant-resolution/cache.qnt +=
action start(r: int, a: str): bool = all {
  phase.get(r) == Waiting,
  phase' = phase.set(r, Running),
  selectedAlias' = selectedAlias.set(r, a),
  now' = now, tenantFiles' = tenantFiles, configurationCache' = configurationCache,
  cacheAvailable' = cacheAvailable, copy' = copy, owedWrite' = owedWrite, used' = used,
  resolvedAt' = resolvedAt, supersededAt' = supersededAt, failedOn' = failedOn,
}
```

Every tenant-dependent step of a running request uses its tenant configuration, and a request may take any number of
them. A step uses the request's copy when it has one (SPEC-TENANT-019). Otherwise it uses the cached configuration for
the selected alias while that is within its cache lifetime and the cache is available. A cached configuration's lifetime
counts from when its tenant file was read, not from when it was cached, so a write that lands late can't keep a
configuration that an edit has since superseded for longer than one cache lifetime after the edit (SPEC-TENANT-020).
Otherwise it reads the tenant file: a good file gives the copy and owes the cache a write, and a missing or broken one
ends the request as a failure. A request whose cache is unavailable owes no write. The cache is keyed by tenant alias,
so a request only ever finds its own tenant's entry (SPEC-TENANT-018).

```quint tenant-resolution/cache.qnt +=
  def fresh(a: str): bool =
    cacheAvailable and configurationCache.keys().contains(a) and now < configurationCache.get(a).readAt + CacheLifetime

  action resolveWith(r: int, c: TenantConfiguration, owed: Owed): bool = all {
    copy' = copy.set(r, Holds(c)),
    owedWrite' = owedWrite.set(r, owed),
    used' = used.set(r, used.get(r).union(Set(c))),
    resolvedAt' = resolvedAt.set(r, now),
    phase' = phase, failedOn' = failedOn,
  }

  action endInFailure(r: int, f: TenantFile): bool = all {
    phase' = phase.set(r, Ended),
    failedOn' = failedOn.put(r, f),
    copy' = copy, owedWrite' = owedWrite, used' = used, resolvedAt' = resolvedAt,
  }

  action useConfiguration(r: int): bool = all {
    phase.get(r) == Running,
    val a = selectedAlias.get(r)
    match copy.get(r) {
      | Holds(c) => all {
          used' = used.set(r, used.get(r).union(Set(c))),
          phase' = phase, copy' = copy, owedWrite' = owedWrite, resolvedAt' = resolvedAt, failedOn' = failedOn,
        }
      | NoCopy =>
          if (fresh(a)) resolveWith(r, configurationCache.get(a).configuration, NothingOwed)
          else match tenantFiles.get(a) {
            | Good(v) => resolveWith(r, { alias: a, version: v }, 
                          if (cacheAvailable) Owes({ configuration: { alias: a, version: v }, readAt: now, cachedAt: -1 })
                          else NothingOwed)
            | Missing => endInFailure(r, Missing)
            | Broken => endInFailure(r, Broken)
          }
    },
    now' = now, tenantFiles' = tenantFiles, configurationCache' = configurationCache,
    cacheAvailable' = cacheAvailable, selectedAlias' = selectedAlias, supersededAt' = supersededAt,
  }
```

An owed write puts the configuration the request read under its alias, with the time its file was read. `cachedAt`
records when the write landed; it observes and never steers. A write while the cache is
unavailable is lost. A request ends when its work is done, whatever it still owes the cache.

```quint tenant-resolution/cache.qnt +=
  action writeCache(r: int): bool = all {
    owedWrite.get(r) != NothingOwed,
    val e = match owedWrite.get(r) {
      | Owes(x) => x
      | NothingOwed => { configuration: { alias: "", version: 0 }, readAt: 0, cachedAt: 0 }
    }
    all {
      configurationCache' = if (cacheAvailable) configurationCache.put(e.configuration.alias, { ...e, cachedAt: now })
                            else configurationCache,
      owedWrite' = owedWrite.set(r, NothingOwed),
    },
    now' = now, tenantFiles' = tenantFiles, cacheAvailable' = cacheAvailable, phase' = phase,
    selectedAlias' = selectedAlias, copy' = copy, used' = used, resolvedAt' = resolvedAt,
    supersededAt' = supersededAt, failedOn' = failedOn,
  }

  action end(r: int): bool = all {
    phase.get(r) == Running,
    phase' = phase.set(r, Ended),
    now' = now, tenantFiles' = tenantFiles, configurationCache' = configurationCache,
    cacheAvailable' = cacheAvailable, selectedAlias' = selectedAlias, copy' = copy, owedWrite' = owedWrite,
    used' = used, resolvedAt' = resolvedAt, supersededAt' = supersededAt, failedOn' = failedOn,
  }
```

## Operators, the cache and the clock

An operator replaces a tenant file whole: with a new version, or with a missing or broken file. Replacing a good file
supersedes its configuration now. Each read sees one whole file, old or new.

```quint tenant-resolution/cache.qnt +=
  def latestVersion(a: str): int = match tenantFiles.get(a) {
    | Good(v) => v
    | _ => supersededAt.keys().filter(c => c.alias == a).fold(1, (m, c) => if (c.version > m) c.version else m)
  }

  action edit(a: str, f: TenantFile): bool = all {
    tenantFiles.get(a) != f,
    match f { | Good(v) => v == latestVersion(a) + 1 and v <= LastVersion | _ => true },
    tenantFiles' = tenantFiles.set(a, f),
    supersededAt' = match tenantFiles.get(a) {
      | Good(v) => supersededAt.put({ alias: a, version: v }, now)
      | _ => supersededAt
    },
    now' = now, configurationCache' = configurationCache, cacheAvailable' = cacheAvailable, phase' = phase,
    selectedAlias' = selectedAlias, copy' = copy, owedWrite' = owedWrite, used' = used,
    resolvedAt' = resolvedAt, failedOn' = failedOn,
  }
```

The cache can become unavailable and available again at any step, and keeps its entries across an outage. Time moves
one tick at a time until the last tick, and nothing else has to happen meanwhile.

```quint tenant-resolution/cache.qnt +=
  action setCacheAvailable(b: bool): bool = all {
    cacheAvailable != b,
    cacheAvailable' = b,
    now' = now, tenantFiles' = tenantFiles, configurationCache' = configurationCache, phase' = phase,
    selectedAlias' = selectedAlias, copy' = copy, owedWrite' = owedWrite, used' = used,
    resolvedAt' = resolvedAt, supersededAt' = supersededAt, failedOn' = failedOn,
  }

  action tick: bool = all {
    now < LastTick,
    now' = now + 1,
    tenantFiles' = tenantFiles, configurationCache' = configurationCache, cacheAvailable' = cacheAvailable,
    phase' = phase, selectedAlias' = selectedAlias, copy' = copy, owedWrite' = owedWrite, used' = used,
    resolvedAt' = resolvedAt, supersededAt' = supersededAt, failedOn' = failedOn,
  }

  action idle: bool = all {
    now' = now, tenantFiles' = tenantFiles, configurationCache' = configurationCache,
    cacheAvailable' = cacheAvailable, phase' = phase, selectedAlias' = selectedAlias, copy' = copy,
    owedWrite' = owedWrite, used' = used, resolvedAt' = resolvedAt, supersededAt' = supersededAt,
    failedOn' = failedOn,
  }

  action step = {
    nondet r = Requests.oneOf()
    nondet a = Aliases.oneOf()
    nondet f = Set(Missing, Broken, Good(1), Good(2)).oneOf()
    nondet b = Set(true, false).oneOf()
    any { start(r, a), useConfiguration(r), writeCache(r), end(r), edit(a, f), setCacheAvailable(b), tick, idle }
  }
```

## Claims

SPEC-TENANT-018: every configuration a request used was read from a tenant file named for its own selected alias.

```quint tenant-resolution/cache.qnt +=
// SPEC-TENANT-018
invariant ownTenantOnly = Requests.forall(r => used.get(r).forall(c => c.alias == selectedAlias.get(r)))
```

SPEC-TENANT-019: every step of a request used the same configuration, so it used at most one.

```quint tenant-resolution/cache.qnt +=
// SPEC-TENANT-019
invariant oneConfigurationPerRequest = Requests.forall(r => used.get(r).size() <= 1)
```

SPEC-TENANT-020: a configuration superseded by an edit is never used by a request that resolved more than one cache
lifetime after that edit.

```quint tenant-resolution/cache.qnt +=
// SPEC-TENANT-020
invariant editReachesLaterRequests = Requests.forall(r => used.get(r).forall(c =>
  not(supersededAt.keys().contains(c) and resolvedAt.get(r) > supersededAt.get(c) + CacheLifetime)))
```

SPEC-TENANT-021 and 022: a request fails only when the tenant file it read was missing or broken at that moment. A
failure remembered from an earlier request, or one caused by an unavailable cache, would end a request whose file is
good.

```quint tenant-resolution/cache.qnt +=
// SPEC-TENANT-021, SPEC-TENANT-022
invariant failsOnlyOnItsFile = failedOn.keys().forall(r => match failedOn.get(r) { | Good(_) => false | _ => true })
```

## Witnesses

Each observation is a state some trace must reach, so the invariants are not passing over states that never happen: a
request served from the cache, one served a configuration that an edit had already superseded, one served from its
file while the cache was unavailable, a request that failed, and two tenants served side by side.

```quint tenant-resolution/cache.qnt +=
  // SPEC-TENANT-018, SPEC-TENANT-020
  observation servedFromCache = Requests.exists(r => used.get(r).size() == 1 and owedWrite.get(r) == NothingOwed
    and resolvedAt.get(r) >= 0 and configurationCache.keys().exists(k => used.get(r).contains(configurationCache.get(k).configuration)))

  // SPEC-TENANT-019, SPEC-TENANT-020
  observation servedSuperseded = Requests.exists(r => used.get(r).exists(c =>
    supersededAt.keys().contains(c) and resolvedAt.get(r) > supersededAt.get(c)))

  // SPEC-TENANT-020: a request read its file before an edit and its cache write landed after it.
  observation lateWriteAfterEdit = configurationCache.keys().exists(k =>
    val e = configurationCache.get(k)
    supersededAt.keys().contains(e.configuration) and e.cachedAt > supersededAt.get(e.configuration))

  // SPEC-TENANT-022
  observation servedDuringOutage = not(cacheAvailable) and Requests.exists(r => resolvedAt.get(r) == now)

  // SPEC-TENANT-021
  observation failedOnBrokenFile = failedOn.keys().size() > 0

  // SPEC-TENANT-018
  observation twoTenantsServed = Requests.exists(r => Requests.exists(s =>
    used.get(r).size() == 1 and used.get(s).size() == 1 and selectedAlias.get(r) != selectedAlias.get(s)))
}
```
