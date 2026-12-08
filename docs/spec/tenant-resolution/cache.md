# Tenant configuration cache: does every request get one current configuration of its own tenant?

Requests run at the same time as each other and as operators editing tenant files. Each request takes its tenant
configuration from its own copy, then the configuration cache, then its tenant file. This file models those three
places over time and checks SPEC-TENANT-018 to 022, from the [claim map](README.md#claim-map), across every
interleaving within its bounds.

## What the model holds

The bounds are two tenant aliases, two requests, a cache lifetime of 2 ticks, and at most two versions of a tenant file,
with only springfield's file ever edited. A request that ends can start again as a new request, so two are enough for
any number of requests over time, two at a time: one request can owe the cache an old configuration while the other
reads the new one, writes it and starts again to read the cache. A third request at that moment would find the cache
as it was before both writes, as a request that read earlier does. Two tenants are enough to tell one tenant's
configuration from another's, and that needs no edits; every claim about edits is about one tenant's file, so one
edited tenant is enough.

Time is kept as ages, not clock times: how many ticks ago each cached or owed configuration's tenant file was read, and
how many ticks ago each superseded configuration was superseded. The claims only ever ask whether an age is within one
cache lifetime, so a read age stops at the cache lifetime and an edit age one tick past it. The model then has finitely
many states and no last tick, and its checks cover any length of time.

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
  pure val Requests: Set[int] = Set(1, 2)
  pure val EditedAliases: Set[str] = Set("springfield")
  pure val CacheLifetime: int = 2
  pure val LastVersion: int = 2

  type TenantConfiguration = { alias: str, version: int }
  type TenantFile = Missing | Broken | Good(int)
  type Copy = NoCopy | Holds(TenantConfiguration)
  type CachedConfiguration = { configuration: TenantConfiguration, readAge: int }
  type Owed = NothingOwed | Owes(CachedConfiguration)
  type Event = NoEvent | ServedFromCache | ServedSuperseded | ServedDuringOutage | Failed | LateWriteAfterEdit
```

The state is the tenant files, the configuration cache and whether it is available, and each request's
selected alias and copy. A request with no selected alias is waiting to start. A request that read its tenant file may
still owe the cache a write, which it can make at any later step, even after it ends, as a write that is not awaited
would.

`supersededAge` records how long ago each configuration stopped being its file's content. The four `saw` flags each record a
step that broke a claim, and `lastEvent` names the last step worth witnessing; none of these steers the model.

```quint tenant-resolution/cache.qnt +=
  var tenantFiles: str -> TenantFile
  var configurationCache: str -> CachedConfiguration
  var cacheAvailable: bool
  var selectedAlias: int -> str
  var copy: int -> Copy
  var owedWrite: int -> Owed
  var supersededAge: TenantConfiguration -> int

  var sawOtherTenant: bool
  var sawSecondConfiguration: bool
  var sawStaleConfiguration: bool
  var sawFailureOnGoodFile: bool
  var lastEvent: Event

  action init = all {
    tenantFiles' = Aliases.mapBy(_ => Good(1)),
    configurationCache' = Map(),
    cacheAvailable' = true,
    selectedAlias' = Requests.mapBy(_ => ""),
    copy' = Requests.mapBy(_ => NoCopy),
    owedWrite' = Requests.mapBy(_ => NothingOwed),
    supersededAge' = Map(),
    sawOtherTenant' = false,
    sawSecondConfiguration' = false,
    sawStaleConfiguration' = false,
    sawFailureOnGoodFile' = false,
    lastEvent' = NoEvent,
  }
```

## Requests

A request starts with its selected alias and no copy, once it owes the cache nothing from an earlier run.

```quint tenant-resolution/cache.qnt +=
action start(r: int, a: str): bool = all {
  selectedAlias.get(r) == "",
  owedWrite.get(r) == NothingOwed,
  selectedAlias' = selectedAlias.set(r, a),
  tenantFiles' = tenantFiles, configurationCache' = configurationCache,
  cacheAvailable' = cacheAvailable, copy' = copy, owedWrite' = owedWrite, supersededAge' = supersededAge,
  sawOtherTenant' = sawOtherTenant, sawSecondConfiguration' = sawSecondConfiguration,
  sawStaleConfiguration' = sawStaleConfiguration, sawFailureOnGoodFile' = sawFailureOnGoodFile,
  lastEvent' = NoEvent,
}
```

Every tenant-dependent step of a running request uses its tenant configuration, and a request may take any number of
them. A step uses the request's copy when it has one (SPEC-TENANT-019). Otherwise it uses the cached configuration for
the selected alias while that is within its cache lifetime and the cache is available. A cached configuration's
lifetime counts from when its tenant file was read, not from when it was cached, so a write that lands late can't keep
a configuration that an edit has since superseded for longer than one cache lifetime after the edit (SPEC-TENANT-020).
Otherwise it reads the tenant file: a good file gives the copy and owes the cache a write, and a missing or broken one
ends the request as a failure. A request whose cache is unavailable owes no write. The cache is keyed by tenant alias,
so a request only ever finds its own tenant's entry (SPEC-TENANT-018).

```quint tenant-resolution/cache.qnt +=
  def fresh(a: str): bool =
    cacheAvailable and configurationCache.keys().contains(a) and configurationCache.get(a).readAge < CacheLifetime

  def superseded(c: TenantConfiguration): bool = supersededAge.keys().contains(c)

  def stale(c: TenantConfiguration): bool = superseded(c) and supersededAge.get(c) > CacheLifetime

  def isGood(f: TenantFile): bool = match f { | Good(_) => true | _ => false }
```

`use` is one step that uses configuration `c`, and records whether that step broke SPEC-TENANT-018, 019 or 020.

```quint tenant-resolution/cache.qnt +=
  action use(r: int, c: TenantConfiguration, owed: Owed, event: Event): bool = all {
    copy' = copy.set(r, Holds(c)),
    owedWrite' = owedWrite.set(r, owed),
    // SPEC-TENANT-018
    sawOtherTenant' = (sawOtherTenant or c.alias != selectedAlias.get(r)),
    // SPEC-TENANT-019
    sawSecondConfiguration' = (sawSecondConfiguration or (copy.get(r) != NoCopy and copy.get(r) != Holds(c))),
    // SPEC-TENANT-020
    sawStaleConfiguration' = (sawStaleConfiguration or (copy.get(r) == NoCopy and stale(c))),
    selectedAlias' = selectedAlias, sawFailureOnGoodFile' = sawFailureOnGoodFile,
    lastEvent' = event,
  }

  action endInFailure(r: int): bool = all {
    selectedAlias' = selectedAlias.set(r, ""),
    copy' = copy.set(r, NoCopy),
    // SPEC-TENANT-021, SPEC-TENANT-022
    sawFailureOnGoodFile' = (sawFailureOnGoodFile or isGood(tenantFiles.get(selectedAlias.get(r)))),
    owedWrite' = owedWrite, sawOtherTenant' = sawOtherTenant, sawSecondConfiguration' = sawSecondConfiguration,
    sawStaleConfiguration' = sawStaleConfiguration, lastEvent' = Failed,
  }

  action useConfiguration(r: int): bool = all {
    selectedAlias.get(r) != "",
    val a = selectedAlias.get(r)
    match copy.get(r) {
      | Holds(c) => use(r, c, owedWrite.get(r), NoEvent)
      | NoCopy =>
        if (fresh(a))
          val c = configurationCache.get(a).configuration
          use(r, c, NothingOwed, if (superseded(c)) ServedSuperseded else ServedFromCache)
        else match tenantFiles.get(a) {
          | Good(v) => use(
              r,
              { alias: a, version: v },
              if (cacheAvailable) Owes({ configuration: { alias: a, version: v }, readAge: 0 }) else NothingOwed,
              if (cacheAvailable) NoEvent else ServedDuringOutage,
            )
          | _ => endInFailure(r)
        }
    },
    tenantFiles' = tenantFiles, configurationCache' = configurationCache,
    cacheAvailable' = cacheAvailable, supersededAge' = supersededAge,
  }
```

An owed write puts the configuration the request read under its alias, with how long ago its file was read. A write while
the cache is unavailable is lost. A request ends when its work is done, whatever it still owes the cache, and its
place can start again as a new request.

```quint tenant-resolution/cache.qnt +=
  action writeCache(r: int): bool = all {
    owedWrite.get(r) != NothingOwed,
    val e = match owedWrite.get(r) {
      | Owes(x) => x
      | NothingOwed => { configuration: { alias: "", version: 0 }, readAge: 0 }
    }
    all {
      configurationCache' =
        if (cacheAvailable) configurationCache.put(e.configuration.alias, e) else configurationCache,
      lastEvent' = if (cacheAvailable and superseded(e.configuration)) LateWriteAfterEdit else NoEvent,
    },
    owedWrite' = owedWrite.set(r, NothingOwed),
    tenantFiles' = tenantFiles, cacheAvailable' = cacheAvailable, selectedAlias' = selectedAlias,
    copy' = copy, supersededAge' = supersededAge, sawOtherTenant' = sawOtherTenant,
    sawSecondConfiguration' = sawSecondConfiguration, sawStaleConfiguration' = sawStaleConfiguration,
    sawFailureOnGoodFile' = sawFailureOnGoodFile,
  }

  action end(r: int): bool = all {
    selectedAlias.get(r) != "",
    selectedAlias' = selectedAlias.set(r, ""),
    copy' = copy.set(r, NoCopy),
    tenantFiles' = tenantFiles, configurationCache' = configurationCache,
    cacheAvailable' = cacheAvailable, owedWrite' = owedWrite, supersededAge' = supersededAge,
    sawOtherTenant' = sawOtherTenant, sawSecondConfiguration' = sawSecondConfiguration,
    sawStaleConfiguration' = sawStaleConfiguration, sawFailureOnGoodFile' = sawFailureOnGoodFile,
    lastEvent' = NoEvent,
  }
```

## Operators, the cache and the clock

An operator replaces a tenant file whole: with a new version, or with a missing or broken file. Replacing a good file
supersedes its configuration now. Each read sees one whole file, old or new.

```quint tenant-resolution/cache.qnt +=
  def latestVersion(a: str): int =
    val current = match tenantFiles.get(a) { | Good(v) => v | _ => 1 }
    supersededAge.keys().filter(c => c.alias == a).fold(current, (m, c) => if (c.version > m) c.version else m)

  action edit(a: str, f: TenantFile): bool = all {
    tenantFiles.get(a) != f,
    match f { | Good(v) => v == latestVersion(a) + 1 and v <= LastVersion | _ => true },
    tenantFiles' = tenantFiles.set(a, f),
    supersededAge' = match tenantFiles.get(a) {
      | Good(v) => supersededAge.put({ alias: a, version: v }, 0)
      | _ => supersededAge
    },
    configurationCache' = configurationCache, cacheAvailable' = cacheAvailable,
    selectedAlias' = selectedAlias, copy' = copy, owedWrite' = owedWrite, sawOtherTenant' = sawOtherTenant,
    sawSecondConfiguration' = sawSecondConfiguration, sawStaleConfiguration' = sawStaleConfiguration,
    sawFailureOnGoodFile' = sawFailureOnGoodFile, lastEvent' = NoEvent,
  }
```

The cache can become unavailable and available again at any step, and keeps its entries across an outage. A tick ages
every read and every edit by one, up to the cap.

```quint tenant-resolution/cache.qnt +=
  action setCacheAvailable(b: bool): bool = all {
    cacheAvailable != b,
    cacheAvailable' = b,
    tenantFiles' = tenantFiles, configurationCache' = configurationCache,
    selectedAlias' = selectedAlias, copy' = copy, owedWrite' = owedWrite, supersededAge' = supersededAge,
    sawOtherTenant' = sawOtherTenant, sawSecondConfiguration' = sawSecondConfiguration,
    sawStaleConfiguration' = sawStaleConfiguration, sawFailureOnGoodFile' = sawFailureOnGoodFile,
    lastEvent' = NoEvent,
  }

  def older(age: int, cap: int): int = if (age < cap) age + 1 else cap

  action tick: bool = all {
    configurationCache' = configurationCache.keys().mapBy(a =>
      val e = configurationCache.get(a)
      { ...e, readAge: older(e.readAge, CacheLifetime) }),
    owedWrite' = owedWrite.keys().mapBy(r => match owedWrite.get(r) {
      | Owes(e) => Owes({ ...e, readAge: older(e.readAge, CacheLifetime) })
      | NothingOwed => NothingOwed
    }),
    supersededAge' = supersededAge.keys().mapBy(c => older(supersededAge.get(c), CacheLifetime + 1)),
    tenantFiles' = tenantFiles, cacheAvailable' = cacheAvailable, selectedAlias' = selectedAlias, copy' = copy,
    sawOtherTenant' = sawOtherTenant, sawSecondConfiguration' = sawSecondConfiguration,
    sawStaleConfiguration' = sawStaleConfiguration, sawFailureOnGoodFile' = sawFailureOnGoodFile,
    lastEvent' = NoEvent,
  }

  action step = {
    nondet r = Requests.oneOf()
    nondet a = Aliases.oneOf()
    nondet e = EditedAliases.oneOf()
    nondet f = Set(Missing, Broken, Good(1), Good(2)).oneOf()
    nondet b = Set(true, false).oneOf()
    any { start(r, a), useConfiguration(r), writeCache(r), end(r), edit(e, f), setCacheAvailable(b), tick }
  }
```

## Claims

Each invariant says that no step ever broke its claim. `use` and `endInFailure` say what each flag records.

SPEC-TENANT-018: no step used a configuration whose alias is not the request's selected alias.

```quint tenant-resolution/cache.qnt +=
// SPEC-TENANT-018
invariant ownTenantOnly = not(sawOtherTenant)
```

SPEC-TENANT-019: no step of a request used a configuration other than the one its earlier steps used.

```quint tenant-resolution/cache.qnt +=
// SPEC-TENANT-019
invariant oneConfigurationPerRequest = not(sawSecondConfiguration)
```

SPEC-TENANT-020: no request resolved, more than one cache lifetime after an edit, with the configuration that edit
superseded.

```quint tenant-resolution/cache.qnt +=
// SPEC-TENANT-020
invariant editReachesLaterRequests = not(sawStaleConfiguration)
```

SPEC-TENANT-021 and 022: no request failed while the tenant file it named was good. A failure remembered from an earlier
request, or one caused by an unavailable cache, would end a request whose file is good.

```quint tenant-resolution/cache.qnt +=
// SPEC-TENANT-021, SPEC-TENANT-022
invariant failsOnlyOnItsFile = not(sawFailureOnGoodFile)
```

## Witnesses

Each observation is a state some trace must reach, so the invariants are not passing over states that never happen: a
request served from the cache; one served, within its cache lifetime, a configuration an edit had superseded; a
configuration written to the cache after an edit had superseded it; a request served from its file while the cache was
unavailable; a request that failed; and two running requests holding two tenants' configurations.

```quint tenant-resolution/cache.qnt +=
  // SPEC-TENANT-018, SPEC-TENANT-020
  observation servedFromCache = lastEvent == ServedFromCache

  // SPEC-TENANT-020
  observation servedSupersededWithinLifetime = lastEvent == ServedSuperseded

  // SPEC-TENANT-020: a request read its file before an edit and its cache write landed after it.
  observation lateWriteAfterEdit = lastEvent == LateWriteAfterEdit

  // SPEC-TENANT-022
  observation servedDuringOutage = lastEvent == ServedDuringOutage

  // SPEC-TENANT-021
  observation failedOnBrokenFile = lastEvent == Failed

  // SPEC-TENANT-018
  observation twoTenantsServed = Requests.exists(r => Requests.exists(s =>
    match copy.get(r) {
      | Holds(c) => match copy.get(s) { | Holds(d) => c.alias != d.alias | NoCopy => false }
      | NoCopy => false
    }))
}
```
