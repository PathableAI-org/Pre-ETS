# Tenant configuration cache: does an edit reach every later request?

Requests run at the same time as each other and as operators editing tenant files. Each request takes its tenant
configuration from its own copy, then the configuration cache, then its tenant file. This file models those three
places over time and checks SPEC-TENANT-028, from the [claim map](README.md#claim-map), across every interleaving within
its bounds. The other claims about the cache are rules for the code, in [rules.md](rules.md#taking-tenant-configuration);
this model follows them, and checks none of them.

## What the model holds

The bounds are two tenant aliases, two requests, a cache lifetime of 2 ticks, and at most two versions of a tenant file,
with only springfield's file ever edited. A request that ends can start again as a new request, so two are enough for
any number of requests over time, two at a time: one request can owe the cache an old configuration while the other
reads the new one, writes it and starts again to read the cache. A third request at that moment would find the cache
as it was before both writes, as a request that read earlier does. Two tenants give the cache entries under two keys;
the claim is about one tenant's file, so one edited tenant is enough. A cache lifetime of 2 ticks is the smallest in
which an entry can be served after the tick its file was read in. With 1, a design whose cache hits renew an entry's
lifetime would behave exactly like one whose entries expire one lifetime after the read, so the check could not tell
them apart.

Time is kept as ages, not clock times: how many ticks ago each cached or owed configuration's tenant file was read, and
how many ticks ago each superseded configuration was superseded. The claim only ever asks whether an age is within one
cache lifetime, so a read age stops at the cache lifetime and an edit age one tick past it. The model then has finitely
many states and no last tick, and its check covers any length of time.

Which alias a request selects is [rules.md](rules.md), and which outcome a request that finds no cached configuration
gets is [outcomes.md](outcomes.md). Here a request is given its selected alias, and a tenant file is good, holding one
version of its tenant configuration, or broken. Broken stands for every missing file and every file or directory
failure in the outcome table: none of them is ever cached, so the cache treats them alike. Which failure outcome a
request ends with is not this file's question.

A container holds nothing between requests, so containers are not modeled: a request's own copy lives as long as the
request, and the cache is the one thing containers share. Any request may run on any container.

```quint tenant_resolution/cache.qnt +=
module cache {
  pure val Aliases: Set[str] = Set("springfield", "riverside")
  pure val Requests: Set[int] = Set(1, 2)
  pure val EditedAliases: Set[str] = Set("springfield")
  pure val CacheLifetime: int = 2
  pure val LastVersion: int = 2

  type TenantConfiguration = { alias: str, version: int }
  type TenantFile = Broken | Good(int)
  type Copy = NoCopy | Holds(TenantConfiguration)
  type CachedConfiguration = { configuration: TenantConfiguration, readAge: int }
  type CacheRead = Hit(TenantConfiguration) | Miss | ReadError
  type OwedWrite = { key: str, entry: CachedConfiguration }
  type Owed = NothingOwed | Owes(OwedWrite)
  type Event = NoEvent | ServedFromCache | ServedSuperseded | ServedDuringOutage | Failed | LateWriteAfterEdit
    | UsedCopyAfterEdit | ResolvedLongAfterEdit
  type Observed = { staleConfiguration: bool, lastEvent: Event }
```

The state is the tenant files, the configuration cache and whether it is available, and each request's selected alias
and copy. A request with no selected alias is waiting to start. A request that read its tenant file may still owe the
cache a write, which it can make at any later step, even after it ends, as a write the request does not wait for
would.

The rest observes and never steers. `supersededAge` records how long ago each configuration stopped being its file's
content. `observed` holds a flag set by any step that breaks the claim, and the last step worth witnessing.

```quint tenant_resolution/cache.qnt +=
  var tenantFiles: str -> TenantFile
  var configurationCache: str -> CachedConfiguration
  var cacheAvailable: bool
  var selectedAlias: int -> str
  var copy: int -> Copy
  var owedWrite: int -> Owed
  var supersededAge: TenantConfiguration -> int
  var observed: Observed

  action init = all {
    tenantFiles' = Aliases.mapBy(_ => Good(1)),
    configurationCache' = Map(),
    cacheAvailable' = true,
    selectedAlias' = Requests.mapBy(_ => ""),
    copy' = Requests.mapBy(_ => NoCopy),
    owedWrite' = Requests.mapBy(_ => NothingOwed),
    supersededAge' = Map(),
    observed' = { staleConfiguration: false, lastEvent: NoEvent },
  }
```

## Requests

A request starts with its selected alias and no copy. A request's place waits until the request before it in that
place owes the cache nothing, so each place has at most one write in flight; the other place carries on meanwhile, and
the owed write can still land at any later step.

```quint tenant_resolution/cache.qnt +=
action start(r: int, a: str): bool = all {
  selectedAlias.get(r) == "",
  owedWrite.get(r) == NothingOwed,
  selectedAlias' = selectedAlias.set(r, a),
  observed' = { ...observed, lastEvent: NoEvent },
  tenantFiles' = tenantFiles, configurationCache' = configurationCache, cacheAvailable' = cacheAvailable,
  copy' = copy, owedWrite' = owedWrite, supersededAge' = supersededAge,
}
```

A cache read is a collaborator: it finds a configuration within its cache lifetime, misses, or fails because the cache
is unavailable. A cached configuration's lifetime counts from when its tenant file was read, not from when it was
cached, so a write that lands late can't keep a configuration that an edit has since superseded for longer than one
cache lifetime after the edit.

```quint tenant_resolution/cache.qnt +=
  def cacheRead(a: str): CacheRead =
    if (not(cacheAvailable)) ReadError
    else if (not(configurationCache.keys().contains(a))) Miss
    else if (configurationCache.get(a).readAge < CacheLifetime) Hit(configurationCache.get(a).configuration)
    else Miss

  def superseded(c: TenantConfiguration): bool = supersededAge.keys().contains(c)

  def stale(c: TenantConfiguration): bool = superseded(c) and supersededAge.get(c) > CacheLifetime
```

Every tenant-dependent step of a running request uses its tenant configuration, and a request may take any number of
them. `use` is one step that uses configuration `c`, and records whether, as the request resolves, it took a
configuration superseded more than one cache lifetime ago. Only a request's first use is checked, since later uses take
the request's own copy. `endInFailure` ends a request as a failure.

```quint tenant_resolution/cache.qnt +=
  action use(r: int, c: TenantConfiguration, owed: Owed, event: Event): bool = all {
    copy' = copy.set(r, Holds(c)),
    owedWrite' = owedWrite.set(r, owed),
    observed' = {
      // SPEC-TENANT-028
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
    observed' = { ...observed, lastEvent: Failed },
    owedWrite' = owedWrite,
  }
```

A step uses the request's copy when it has one. Otherwise it reads the cache, under the request's selected alias, and
uses a configuration found there. On a miss or a read error it reads the tenant file: a good file gives the copy and
owes the cache a write, and a broken one ends the request as a failure. A request that could not read the cache owes
it no write. The model takes each read of a tenant file as one instant; a real read's age counts from no later than
when the read begins, so a read that returns the file from before an edit is never younger than that edit.

```quint tenant_resolution/cache.qnt +=
action useConfiguration(r: int): bool = all {
  selectedAlias.get(r) != "",
  val a = selectedAlias.get(r)
  match copy.get(r) {
    | Holds(c) => use(r, c, owedWrite.get(r), if (tenantFiles.get(a) != Good(c.version)) UsedCopyAfterEdit else NoEvent)
    | NoCopy => match cacheRead(a) {
        | Hit(c) => use(r, c, NothingOwed, if (superseded(c)) ServedSuperseded else ServedFromCache)
        | _ => match tenantFiles.get(a) {
            | Good(v) => use(
                r,
                { alias: a, version: v },
                if (cacheAvailable) Owes({ key: a, entry: { configuration: { alias: a, version: v }, readAge: 0 } })
                  else NothingOwed,
                if (not(cacheAvailable)) ServedDuringOutage else NoEvent,
              )
            | Broken => endInFailure(r)
          }
      }
  },
  tenantFiles' = tenantFiles, configurationCache' = configurationCache, cacheAvailable' = cacheAvailable,
  supersededAge' = supersededAge,
}
```

An owed write puts the configuration the request read under the alias it read for, with how long ago its file was
read. A write while the cache is unavailable is lost. A request ends when its work is done, whatever it still owes the
cache, and its place can start again as a new request.

```quint tenant_resolution/cache.qnt +=
  action writeCache(r: int): bool = all {
    owedWrite.get(r) != NothingOwed,
    val e = match owedWrite.get(r) {
      | Owes(x) => x
      | NothingOwed => { key: "", entry: { configuration: { alias: "", version: 0 }, readAge: 0 } }
    }
    all {
      configurationCache' = if (cacheAvailable) configurationCache.put(e.key, e.entry) else configurationCache,
      observed' = {
        ...observed,
        lastEvent: if (cacheAvailable and superseded(e.entry.configuration)) LateWriteAfterEdit else NoEvent,
      },
    },
    owedWrite' = owedWrite.set(r, NothingOwed),
    tenantFiles' = tenantFiles, cacheAvailable' = cacheAvailable, selectedAlias' = selectedAlias, copy' = copy,
    supersededAge' = supersededAge,
  }

  action end(r: int): bool = all {
    selectedAlias.get(r) != "",
    selectedAlias' = selectedAlias.set(r, ""),
    copy' = copy.set(r, NoCopy),
    observed' = { ...observed, lastEvent: NoEvent },
    tenantFiles' = tenantFiles, configurationCache' = configurationCache, cacheAvailable' = cacheAvailable,
    owedWrite' = owedWrite, supersededAge' = supersededAge,
  }
```

## Operators, the cache and the clock

An operator replaces a tenant file whole: with a new version, or with a broken file. Replacing a good file supersedes
its configuration now. Each read sees one whole file, old or new.

```quint tenant_resolution/cache.qnt +=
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
    copy' = copy, owedWrite' = owedWrite,
  }
```

The cache can become unavailable and available again at any step, and keeps its entries across an outage. A tick ages
every read and every edit by one, up to the cap.

```quint tenant_resolution/cache.qnt +=
  action setCacheAvailable(b: bool): bool = all {
    cacheAvailable != b,
    cacheAvailable' = b,
    observed' = { ...observed, lastEvent: NoEvent },
    tenantFiles' = tenantFiles, configurationCache' = configurationCache, selectedAlias' = selectedAlias,
    copy' = copy, owedWrite' = owedWrite, supersededAge' = supersededAge,
  }

  def older(age: int, cap: int): int = if (age < cap) age + 1 else cap

  action tick: bool = all {
    configurationCache' = configurationCache.keys().mapBy(a =>
      { ...configurationCache.get(a), readAge: older(configurationCache.get(a).readAge, CacheLifetime) }),
    owedWrite' = owedWrite.keys().mapBy(r => match owedWrite.get(r) {
      | Owes(w) => Owes({ ...w, entry: { ...w.entry, readAge: older(w.entry.readAge, CacheLifetime) } })
      | NothingOwed => NothingOwed
    }),
    supersededAge' = supersededAge.keys().mapBy(c => older(supersededAge.get(c), CacheLifetime + 1)),
    observed' = { ...observed, lastEvent: NoEvent },
    tenantFiles' = tenantFiles, cacheAvailable' = cacheAvailable, selectedAlias' = selectedAlias, copy' = copy,
  }

  action step = {
    nondet r = Requests.oneOf()
    nondet a = Aliases.oneOf()
    nondet e = EditedAliases.oneOf()
    nondet f = Set(Broken).union(2.to(LastVersion).map(v => Good(v))).oneOf()
    nondet b = Set(true, false).oneOf()
    any { start(r, a), useConfiguration(r), writeCache(r), end(r), edit(e, f), setCacheAvailable(b), tick }
  }
```

## Claim

The flag invariant says that no step ever broke the claim. `stale` is a configuration superseded more than one cache
lifetime ago, and `use` records a request that resolved with one.

```quint tenant_resolution/cache.qnt +=
// SPEC-TENANT-028
invariant editReachesLaterRequests = not(observed.staleConfiguration)
```

## Witnesses

Each observation is a state some trace must reach, so the invariant is not passing over states that never happen: a
request served from the cache; one served, within its cache lifetime, a configuration an edit had superseded; a
configuration written to the cache after an edit had superseded it; a request that resolved more than one cache
lifetime after an edit; a request served from its file while the cache was unavailable; a request that failed on a
broken file; and a step that used its request's copy after an edit.

```quint tenant_resolution/cache.qnt +=
  // SPEC-TENANT-028
  observation servedFromCache = observed.lastEvent == ServedFromCache

  // SPEC-TENANT-028
  observation servedSupersededWithinLifetime = observed.lastEvent == ServedSuperseded

  // SPEC-TENANT-028: a request resolved more than one cache lifetime after an edit to its tenant's file.
  observation resolvedLongAfterEdit = observed.lastEvent == ResolvedLongAfterEdit

  // SPEC-TENANT-028: a request read its file before an edit and its cache write landed after it.
  observation lateWriteAfterEdit = observed.lastEvent == LateWriteAfterEdit

  // SPEC-TENANT-028: a request read its file while the cache was unavailable, and the entry there kept aging.
  observation servedDuringOutage = observed.lastEvent == ServedDuringOutage

  // SPEC-TENANT-028: an edit can break a file, and the next request that reads it fails.
  observation failedOnBrokenFile = observed.lastEvent == Failed

  // SPEC-TENANT-028: a request kept its configuration after an edit, which the claim allows.
  observation usedCopyAfterEdit = observed.lastEvent == UsedCopyAfterEdit
}
```
