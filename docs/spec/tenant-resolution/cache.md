# Tenant configuration cache: does every request get one current configuration of its own tenant?

Requests run at the same time as each other and as operators editing tenant files. Each request takes its tenant
configuration from its own copy, then the configuration cache, then its tenant file. This file models those three
places over time and checks SPEC-TENANT-018 to 021, 031 and 033, from the [claim map](README.md#claim-map), across every
interleaving within its bounds.

## What the model holds

The bounds are two tenant aliases, two requests, a cache lifetime of 2 ticks, and at most two versions of a tenant file,
with only springfield's file ever edited. A request that ends can start again as a new request, so two are enough for
any number of requests over time, two at a time: one request can owe the cache an old configuration while the other
reads the new one, writes it and starts again to read the cache. A third request at that moment would find the cache
as it was before both writes, as a request that read earlier does. Two tenants are enough to tell one tenant's
configuration from another's, and that needs no edits; every claim about edits is about one tenant's file, so one
edited tenant is enough. A cache lifetime of 2 ticks is the smallest in which an entry can be served after the tick its
file was read in. With 1, a design whose cache hits renew an entry's lifetime would behave exactly like one whose
entries expire one lifetime after the read, so the check could not tell them apart.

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
  type CacheEntry = CachedFailure | Cached(CachedConfiguration)
  type CacheRead = Hit(TenantConfiguration) | HitFailure | Miss | ReadError
  type OwedWrite = { key: str, entry: CachedConfiguration }
  type Owed = NothingOwed | Owes(OwedWrite)
  type Event = NoEvent | ServedFromCache | ServedSuperseded | ServedDuringOutage | Failed | LateWriteAfterEdit
    | ResolvedAfterFailure | UsedCopyAfterEdit | ServedWhileFileBroken | ResolvedLongAfterEdit
  type Observed = {
    otherTenant: bool, secondConfiguration: bool, staleConfiguration: bool, failureOnGoodFile: bool,
    failureWhileCached: bool,
    failedAliases: Set[str], lastEvent: Event,
  }
```

The state is the tenant files, the configuration cache and whether it is available, and each request's selected alias
and copy. A request with no selected alias is waiting to start. A request that read its tenant file may still owe the
cache a write, which it can make at any later step, even after it ends, as a write the request does not wait for
would. A cache entry can hold a failure as well as a configuration; this design never writes one (SPEC-TENANT-021).

The rest observes and never steers. `supersededAge` records how long ago each configuration stopped being its file's
content, and `firstUsed` the configuration each request's first step used. `observed` holds a flag for each claim,
set by any step that breaks it, the aliases on which a request has failed, and the last step worth witnessing.

```quint tenant-resolution/cache.qnt +=
  var tenantFiles: str -> TenantFile
  var configurationCache: str -> CacheEntry
  var cacheAvailable: bool
  var selectedAlias: int -> str
  var copy: int -> Copy
  var owedWrite: int -> Owed
  var supersededAge: TenantConfiguration -> int
  var firstUsed: int -> Copy
  var observed: Observed

  action init = all {
    tenantFiles' = Aliases.mapBy(_ => Good(1)),
    configurationCache' = Map(),
    cacheAvailable' = true,
    selectedAlias' = Requests.mapBy(_ => ""),
    copy' = Requests.mapBy(_ => NoCopy),
    owedWrite' = Requests.mapBy(_ => NothingOwed),
    supersededAge' = Map(),
    firstUsed' = Requests.mapBy(_ => NoCopy),
    observed' = {
      otherTenant: false, secondConfiguration: false, staleConfiguration: false, failureOnGoodFile: false,
      failureWhileCached: false,
      failedAliases: Set(), lastEvent: NoEvent,
    },
  }
```

## Requests

A request starts with its selected alias and no copy. A request's place waits until the request before it in that
place owes the cache nothing, so each place has at most one write in flight; the other place carries on meanwhile, and
the owed write can still land at any later step.

```quint tenant-resolution/cache.qnt +=
action start(r: int, a: str): bool = all {
  selectedAlias.get(r) == "",
  owedWrite.get(r) == NothingOwed,
  selectedAlias' = selectedAlias.set(r, a),
  firstUsed' = firstUsed.set(r, NoCopy),
  observed' = { ...observed, lastEvent: NoEvent },
  tenantFiles' = tenantFiles, configurationCache' = configurationCache, cacheAvailable' = cacheAvailable,
  copy' = copy, owedWrite' = owedWrite, supersededAge' = supersededAge,
}
```

A cache read is a collaborator: it finds a configuration within its cache lifetime, finds a failure, misses, or fails
because the cache is unavailable. A cached configuration's lifetime counts from when its tenant file was read, not
from when it was cached, so a write that lands late can't keep a configuration that an edit has since superseded for
longer than one cache lifetime after the edit (SPEC-TENANT-020).

```quint tenant-resolution/cache.qnt +=
  def cacheRead(a: str): CacheRead =
    if (not(cacheAvailable)) ReadError
    else if (not(configurationCache.keys().contains(a))) Miss
    else match configurationCache.get(a) {
      | CachedFailure => HitFailure
      | Cached(e) => if (e.readAge < CacheLifetime) Hit(e.configuration) else Miss
    }

  def superseded(c: TenantConfiguration): bool = supersededAge.keys().contains(c)

  def stale(c: TenantConfiguration): bool = superseded(c) and supersededAge.get(c) > CacheLifetime

  def isGood(f: TenantFile): bool = match f { | Good(_) => true | _ => false }

  def liveEntry(a: str): bool = cacheAvailable and configurationCache.keys().contains(a)
    and match configurationCache.get(a) { | Cached(e) => e.readAge < CacheLifetime | CachedFailure => false }
```

Every tenant-dependent step of a running request uses its tenant configuration, and a request may take any number of
them. `use` is one step that uses configuration `c`, and records whether it broke SPEC-TENANT-018, 019 or 020: a
configuration of another alias, one other than the request's first, or, when the request resolves, one superseded more
than one cache lifetime ago. `endInFailure` ends a request as a failure and records whether its tenant file was good
(SPEC-TENANT-031), whether the cache held a configuration of its alias within its lifetime (SPEC-TENANT-033), and
whether the request had already used a configuration. This design reaches `endInFailure` only before a request's first
use, so that last flag guards against a design that resolves a request again (SPEC-TENANT-019).

```quint tenant-resolution/cache.qnt +=
  action use(r: int, c: TenantConfiguration, owed: Owed, event: Event): bool = all {
    copy' = copy.set(r, Holds(c)),
    owedWrite' = owedWrite.set(r, owed),
    firstUsed' = if (firstUsed.get(r) == NoCopy) firstUsed.set(r, Holds(c)) else firstUsed,
    observed' = {
      ...observed,
      // SPEC-TENANT-018
      otherTenant: observed.otherTenant or c.alias != selectedAlias.get(r),
      // SPEC-TENANT-019
      secondConfiguration: observed.secondConfiguration
        or (firstUsed.get(r) != NoCopy and firstUsed.get(r) != Holds(c)),
      // SPEC-TENANT-020
      staleConfiguration: observed.staleConfiguration or (copy.get(r) == NoCopy and stale(c)),
      lastEvent: if (event == NoEvent and copy.get(r) == NoCopy and supersededAge.keys().exists(o => o.alias == c.alias and stale(o)))
        ResolvedLongAfterEdit
      else event,
    },
    selectedAlias' = selectedAlias,
  }

  action endInFailure(r: int): bool = all {
    selectedAlias' = selectedAlias.set(r, ""),
    copy' = copy.set(r, NoCopy),
    firstUsed' = firstUsed.set(r, NoCopy),
    observed' = {
      ...observed,
      // SPEC-TENANT-019: a request that has used a configuration never ends in failure.
      secondConfiguration: observed.secondConfiguration or firstUsed.get(r) != NoCopy,
      // SPEC-TENANT-033
      failureWhileCached: observed.failureWhileCached or liveEntry(selectedAlias.get(r)),
      // SPEC-TENANT-031
      failureOnGoodFile: observed.failureOnGoodFile or isGood(tenantFiles.get(selectedAlias.get(r))),
      failedAliases: observed.failedAliases.union(Set(selectedAlias.get(r))),
      lastEvent: Failed,
    },
    owedWrite' = owedWrite,
  }
```

A step uses the request's copy when it has one (SPEC-TENANT-019). Otherwise it reads the cache: a configuration found
there is used, and a failure found there ends the request. On a miss or a read error it reads the tenant file: a good
file gives the copy and owes the cache a write, and a missing or broken one ends the request as a failure. A request
that could not read the cache owes it no write. The model takes each read of a tenant file as one instant; a real
read's age counts from no later than when the read begins, so a read that returns the file from before an edit is
never younger than that edit (SPEC-TENANT-020). A request reads the cache under its selected alias.

```quint tenant-resolution/cache.qnt +=
action useConfiguration(r: int): bool = all {
  selectedAlias.get(r) != "",
  val a = selectedAlias.get(r)
  match copy.get(r) {
    | Holds(c) => use(r, c, owedWrite.get(r), if (tenantFiles.get(a) != Good(c.version)) UsedCopyAfterEdit else NoEvent)
    | NoCopy => match cacheRead(a) {
        | Hit(c) => use(r, c, NothingOwed,
            if (not(isGood(tenantFiles.get(a)))) ServedWhileFileBroken
            else if (superseded(c)) ServedSuperseded
            else ServedFromCache)
        | HitFailure => endInFailure(r)
        | _ => match tenantFiles.get(a) {
            | Good(v) => use(
                r,
                { alias: a, version: v },
                if (cacheAvailable) Owes({ key: a, entry: { configuration: { alias: a, version: v }, readAge: 0 } })
                  else NothingOwed,
                if (not(cacheAvailable)) ServedDuringOutage
                else if (observed.failedAliases.contains(a)) ResolvedAfterFailure
                else NoEvent,
              )
            | _ => endInFailure(r)
          }
      }
  },
  tenantFiles' = tenantFiles, configurationCache' = configurationCache, cacheAvailable' = cacheAvailable,
  supersededAge' = supersededAge,
}
```

An owed write puts the configuration the request read under the key the request chose when it read, the alias it
read for, with how long ago its file was read. The configuration carries the alias of the file it came from apart from
that key, so a design that wrote under any other key would hand one tenant's configuration to another
(SPEC-TENANT-018). A write while the cache is unavailable is lost. A request ends when its work is done, whatever it
still owes the cache, and its place can start again as a new request.

```quint tenant-resolution/cache.qnt +=
  action writeCache(r: int): bool = all {
    owedWrite.get(r) != NothingOwed,
    val e = match owedWrite.get(r) {
      | Owes(x) => x
      | NothingOwed => { key: "", entry: { configuration: { alias: "", version: 0 }, readAge: 0 } }
    }
    all {
      configurationCache' = if (cacheAvailable) configurationCache.put(e.key, Cached(e.entry)) else configurationCache,
      observed' = {
        ...observed,
        lastEvent: if (cacheAvailable and superseded(e.entry.configuration)) LateWriteAfterEdit else NoEvent,
      },
    },
    owedWrite' = owedWrite.set(r, NothingOwed),
    tenantFiles' = tenantFiles, cacheAvailable' = cacheAvailable, selectedAlias' = selectedAlias, copy' = copy,
    supersededAge' = supersededAge, firstUsed' = firstUsed,
  }

  action end(r: int): bool = all {
    selectedAlias.get(r) != "",
    selectedAlias' = selectedAlias.set(r, ""),
    copy' = copy.set(r, NoCopy),
    firstUsed' = firstUsed.set(r, NoCopy),
    observed' = { ...observed, lastEvent: NoEvent },
    tenantFiles' = tenantFiles, configurationCache' = configurationCache, cacheAvailable' = cacheAvailable,
    owedWrite' = owedWrite, supersededAge' = supersededAge,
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
    observed' = { ...observed, lastEvent: NoEvent },
    configurationCache' = configurationCache, cacheAvailable' = cacheAvailable, selectedAlias' = selectedAlias,
    copy' = copy, owedWrite' = owedWrite, firstUsed' = firstUsed,
  }
```

The cache can become unavailable and available again at any step, and keeps its entries across an outage. A tick ages
every read and every edit by one, up to the cap.

```quint tenant-resolution/cache.qnt +=
  action setCacheAvailable(b: bool): bool = all {
    cacheAvailable != b,
    cacheAvailable' = b,
    observed' = { ...observed, lastEvent: NoEvent },
    tenantFiles' = tenantFiles, configurationCache' = configurationCache, selectedAlias' = selectedAlias,
    copy' = copy, owedWrite' = owedWrite, supersededAge' = supersededAge, firstUsed' = firstUsed,
  }

  def older(age: int, cap: int): int = if (age < cap) age + 1 else cap

  action tick: bool = all {
    configurationCache' = configurationCache.keys().mapBy(a => match configurationCache.get(a) {
      | Cached(e) => Cached({ ...e, readAge: older(e.readAge, CacheLifetime) })
      | CachedFailure => CachedFailure
    }),
    owedWrite' = owedWrite.keys().mapBy(r => match owedWrite.get(r) {
      | Owes(w) => Owes({ ...w, entry: { ...w.entry, readAge: older(w.entry.readAge, CacheLifetime) } })
      | NothingOwed => NothingOwed
    }),
    supersededAge' = supersededAge.keys().mapBy(c => older(supersededAge.get(c), CacheLifetime + 1)),
    observed' = { ...observed, lastEvent: NoEvent },
    tenantFiles' = tenantFiles, cacheAvailable' = cacheAvailable, selectedAlias' = selectedAlias, copy' = copy,
    firstUsed' = firstUsed,
  }

  action step = {
    nondet r = Requests.oneOf()
    nondet a = Aliases.oneOf()
    nondet e = EditedAliases.oneOf()
    nondet f = Set(Missing, Broken).union(2.to(LastVersion).map(v => Good(v))).oneOf()
    nondet b = Set(true, false).oneOf()
    any { start(r, a), useConfiguration(r), writeCache(r), end(r), edit(e, f), setCacheAvailable(b), tick }
  }
```

## Claims

Each flag invariant says that no step ever broke its claim; `use` and `endInFailure` say what each flag records.

```quint tenant-resolution/cache.qnt +=
// SPEC-TENANT-018
invariant ownTenantOnly = not(observed.otherTenant)
```

```quint tenant-resolution/cache.qnt +=
// SPEC-TENANT-019
invariant oneConfigurationPerRequest = not(observed.secondConfiguration)
```

`stale` is a configuration superseded more than one cache lifetime ago, and only a request's first use is checked
against it, since later uses take the request's own copy (SPEC-TENANT-019).

```quint tenant-resolution/cache.qnt +=
// SPEC-TENANT-020
invariant editReachesLaterRequests = not(observed.staleConfiguration)
```

An entry is checked against the file named for its key and the versions that file has held, so a failure, a default
or another tenant's configuration under a key breaks this check.

```quint tenant-resolution/cache.qnt +=
// SPEC-TENANT-021
def readFromValidFile(a: str, e: CacheEntry): bool = match e {
  | CachedFailure => false
  | Cached(x) => x.configuration.alias == a
      and (tenantFiles.get(a) == Good(x.configuration.version) or superseded(x.configuration))
}

// SPEC-TENANT-021
invariant cacheHoldsOnlyConfiguration =
  configurationCache.keys().forall(a => readFromValidFile(a, configurationCache.get(a)))
```

A good file here is a valid tenant file, since every directory failure is folded into a broken file. A cache read that
fails is where an unavailable cache could end a request.

```quint tenant-resolution/cache.qnt +=
// SPEC-TENANT-031
invariant validFileNeverFails = not(observed.failureOnGoodFile)
```

A configuration within its lifetime is live while the cache is available; a request that can't read the cache has not
found it.

```quint tenant-resolution/cache.qnt +=
// SPEC-TENANT-033
invariant cachedConfigurationIsUsed = not(observed.failureWhileCached)
```

## Witnesses

Each observation is a state some trace must reach, so the invariants are not passing over states that never happen: a
request served from the cache; one served, within its cache lifetime, a configuration an edit had superseded; a
configuration written to the cache after an edit had superseded it; a request served from its file while the cache was
unavailable; a request that resolved more than one cache lifetime after an edit; a request that failed; one that resolved from a tenant file after a request on that alias had failed; a
step that used its request's copy after an edit; a request served from the cache while its tenant file was missing or
broken; and two running requests holding two tenants' configurations.

```quint tenant-resolution/cache.qnt +=
  // SPEC-TENANT-018, SPEC-TENANT-020
  observation servedFromCache = observed.lastEvent == ServedFromCache

  // SPEC-TENANT-020
  observation servedSupersededWithinLifetime = observed.lastEvent == ServedSuperseded

  // SPEC-TENANT-020: a request resolved more than one cache lifetime after an edit to its tenant's file.
  observation resolvedLongAfterEdit = observed.lastEvent == ResolvedLongAfterEdit

  // SPEC-TENANT-020: a request read its file before an edit and its cache write landed after it.
  observation lateWriteAfterEdit = observed.lastEvent == LateWriteAfterEdit

  // SPEC-TENANT-031
  observation servedDuringOutage = observed.lastEvent == ServedDuringOutage

  // SPEC-TENANT-021, SPEC-TENANT-031
  observation failedOnMissingOrBrokenFile = observed.lastEvent == Failed

  // SPEC-TENANT-021: a tenant file fixed after a failure resolves the next request that reads it.
  observation resolvedAfterFailure = observed.lastEvent == ResolvedAfterFailure

  // SPEC-TENANT-033
  observation servedWhileFileBroken = observed.lastEvent == ServedWhileFileBroken

  // SPEC-TENANT-019: a request kept its configuration after an edit.
  observation usedCopyAfterEdit = observed.lastEvent == UsedCopyAfterEdit

  // SPEC-TENANT-018
  observation twoTenantsServed = Requests.exists(r => Requests.exists(s =>
    match copy.get(r) {
      | Holds(c) => match copy.get(s) { | Holds(d) => c.alias != d.alias | NoCopy => false }
      | NoCopy => false
    }))
}
```
