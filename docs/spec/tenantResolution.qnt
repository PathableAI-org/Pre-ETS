// How each request's tenant is selected: the request's own selected alias. There is no process-wide current tenant. A
// request arrives with a host; one step answers it, from the resolution mode of the system settings and the host.
//
// In host mode the tenant alias is the one label in front of the base hostname. A host with no such label (the base
// hostname itself), with more than one label in front of it, or that is not a valid host answers NotFound. In static
// mode every request selects the one static alias and the host is ignored. The host's label is lowercase: ports and
// case are handled in code.
//
// Assumes: the system configuration model (systemConfiguration.qnt), nested here as `Sys`, because this component is
// the sole user of that state: settings are valid, chosen once and never change, and a component nests a stateful
// instance only when it is that state's sole user. The shared `Alias` type of shared/tenant.qnt. The request's host is
// fixed when the request arrives.
// Guarantees: every request is answered by exactly one step, with one result that never changes after; the system
// settings are never changed here. The module never deadlocks: `finished` stutters once every request is answered.
//
// requestTenantResolution is parameterised by the aliases and the request ids it draws from. The `tenantResolution`
// module at the end instantiates it to check this model on its own.
//
// Covers: two concurrent requests, each answered once, in host mode and in static mode, with hosts that yield one
// alias and hosts that yield none.
// Leaves out: an alias with no tenant file (PREETS-TENANT-005 AC2) and any tenant file, PREETS-TENANT-004 and
// PREETS-TENANT-006, the HTTP status of a not-found answer, ports and case, and wiring into server.qnt.
// Cites: PREETS-TENANT-003 AC1 and AC3; PREETS-TENANT-005 AC1 (partial: the HTTP 404 belongs to the adapter), AC3 and
// AC5.
module requestTenantResolution {
  import tenant.* from "./shared/tenant"

  // The tenant aliases the model draws from.
  const Aliases: Set[Alias]
  // The identities of the concurrent requests.
  const RequestIds: Set[RequestId]

  // The identity of a request.
  type RequestId = str

  // The system settings, which this component alone uses.
  import systemSettings(Aliases = Aliases) as Sys from "./systemConfiguration"

  // What the request's host yields, abstractly. The label is lowercase; ports and case are handled in code.
  type RequestHost =
    | UnderBase(Alias)
    | BareBase
    | ExtraLabels
    | Malformed

  // Where the request is.
  type Phase =
    | Received
    | Answered

  // What resolution answers: no answer yet, a selected tenant alias, or not found.
  type Resolution =
    | Pending
    | Selected(Alias)
    | NotFound

  type RequestState = { host: RequestHost, phase: Phase, result: Resolution }

  // Every request's state.
  var requests: RequestId -> RequestState
  // Bookkeeping, read only by properties: the requests before the latest step.
  var requestsBefore: RequestId -> RequestState

  // Whether the host yields an alias.
  pure def isUnderBase(host: RequestHost): bool =
    match host {
      | UnderBase(_) => true
      | _ => false
    }

  // The result of selecting a tenant for a request with `host` under `mode`.
  pure def selection(mode: Sys::ResolutionMode, host: RequestHost): Resolution =
    match mode {
      | StaticMode(s) => Selected(s)
      | HostMode =>
        match host {
          | UnderBase(a) => Selected(a)
          | _ => NotFound
        }
    }

  // Starts with the given settings and a host for each request. Tests call this with fixed values.
  action initWith(s: Sys::Settings, hosts: RequestId -> RequestHost): bool = all {
    requests' = RequestIds.mapBy(id => { host: hosts.get(id), phase: Received, result: Pending }),
    requestsBefore' = RequestIds.mapBy(id => { host: hosts.get(id), phase: Received, result: Pending }),
    Sys::initWith(s),
  }

  action init = {
    nondet hosts = RequestIds.setOfMaps(
      Aliases.map(a => UnderBase(a)).union(Set(BareBase, ExtraLabels, Malformed))
    ).oneOf()
    nondet s = Sys::ValidSettings.oneOf()
    initWith(s, hosts)
  }

  // The request `id` is answered from the resolution mode and its host.
  action selectTenant(id: RequestId): bool = all {
    requests.get(id).phase == Received,
    requests' = requests.set(id, {
      host: requests.get(id).host,
      phase: Answered,
      result: selection(Sys::settings.mode, requests.get(id).host),
    }),
    requestsBefore' = requests,
    Sys::unchanged,
  }

  // Every request is answered; nothing changes.
  action finished = all {
    RequestIds.forall(id => requests.get(id).phase == Answered),
    requests' = requests,
    requestsBefore' = requests,
    Sys::unchanged,
  }

  action step = {
    nondet id = RequestIds.oneOf()
    any {
      selectTenant(id),
      finished,
    }
  }

  // technical: a request is answered exactly when its result is no longer Pending.
  invariant exactlyOneAnswer =
    RequestIds.forall(id => (requests.get(id).phase == Answered) iff (requests.get(id).result != Pending))

  // technical: once a request is answered, its state never changes.
  invariant answerNeverChanges =
    RequestIds.forall(id => requestsBefore.get(id).phase == Answered implies requests.get(id) == requestsBefore.get(id))

  // PREETS-TENANT-003 AC1, AC3; PREETS-TENANT-005 AC3: a selected alias is the host's label in host mode and the static
  // alias in static mode; no other alias is ever substituted.
  invariant noSubstitution =
    RequestIds.forall(id =>
      match requests.get(id).result {
        | Selected(a) =>
          match Sys::settings.mode {
            | StaticMode(s) => a == s
            | HostMode => requests.get(id).host == UnderBase(a)
          }
        | _ => true
      }
    )

  // PREETS-TENANT-003 AC3; PREETS-TENANT-005 AC5: in static mode every answered request selects the static alias,
  // whatever its host.
  invariant staticModeIgnoresHost =
    match Sys::settings.mode {
      | StaticMode(s) =>
        RequestIds.forall(id => requests.get(id).phase == Answered implies requests.get(id).result == Selected(s))
      | HostMode => true
    }

  // PREETS-TENANT-005 AC1 (partial): in host mode a host that yields no alias is answered NotFound.
  invariant noAliasIsNotFound =
    match Sys::settings.mode {
      | HostMode =>
        RequestIds.forall(id =>
          (requests.get(id).phase == Answered and not(isUnderBase(requests.get(id).host)))
            implies requests.get(id).result == NotFound
        )
      | StaticMode(_) => true
    }

  // PREETS-TENANT-005 AC1 (partial): in host mode some request is answered NotFound.
  observation notFoundInHostMode =
    and {
      Sys::settings.mode == Sys::HostMode,
      RequestIds.exists(id => requests.get(id).result == NotFound),
    }

  // PREETS-TENANT-003 AC1: two requests select different tenants.
  observation twoTenantsSelected =
    RequestIds.exists(i =>
      RequestIds.exists(j =>
        and {
          requests.get(i).phase == Answered,
          requests.get(j).phase == Answered,
          requests.get(i).result != requests.get(j).result,
          requests.get(i).result != NotFound,
          requests.get(j).result != NotFound,
        }
      )
    )

  // PREETS-TENANT-003 AC3; PREETS-TENANT-005 AC5: a malformed host still selects the static alias in static mode.
  observation malformedHostSelectsStatic =
    match Sys::settings.mode {
      | StaticMode(s) =>
        RequestIds.exists(id => requests.get(id).host == Malformed and requests.get(id).result == Selected(s))
      | HostMode => false
    }

  // Host mode: two requests under different aliases select different tenants.
  run hostModeTwoAliasesTest =
    initWith({ mode: Sys::HostMode }, Map("r1" -> UnderBase("springfield"), "r2" -> UnderBase("shelbyville")))
      .then(selectTenant("r1"))
      .then(selectTenant("r2"))
      .expect(
        and {
          requests.get("r1").result == Selected("springfield"),
          requests.get("r2").result == Selected("shelbyville"),
        }
      )

  // Host mode: the base hostname alone, or extra labels in front of it, select no tenant.
  run hostModeBareBaseTest =
    initWith({ mode: Sys::HostMode }, Map("r1" -> BareBase, "r2" -> ExtraLabels))
      .then(selectTenant("r1"))
      .then(selectTenant("r2"))
      .expect(
        and {
          requests.get("r1").result == NotFound,
          requests.get("r2").result == NotFound,
        }
      )

  // Static mode: a malformed host selects the static alias.
  run staticModeMalformedTest =
    initWith({ mode: Sys::StaticMode("springfield") }, Map("r1" -> Malformed, "r2" -> UnderBase("shelbyville")))
      .then(selectTenant("r1"))
      .then(selectTenant("r2"))
      .expect(
        and {
          requests.get("r1").result == Selected("springfield"),
          requests.get("r2").result == Selected("springfield"),
        }
      )
}

// The tenant resolution checked on its own, over two aliases and two concurrent requests.
module tenantResolution {
  import requestTenantResolution(Aliases = Set("springfield", "shelbyville"), RequestIds = Set("r1", "r2")).* from "./tenantResolution"
}
