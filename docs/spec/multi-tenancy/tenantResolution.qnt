// Tenant resolution: how the system settings select the tenant for a request. It dispatches on the resolution mode of
// the settings: static mode to the static tenant resolution protocol, which ignores the request, and host mode to the
// host tenant resolution protocol, which reads the request's host. There is no process-wide current tenant. Other
// components import tenantResolutionInterface; the `tenantResolution` module at the end checks it in static mode, and
// tenantResolutionHostMode.qnt checks it in host mode.
//
// tenantResolutionInterface is stateless: no const, no var, no action and no invariant. tenantResolutionModel answers
// a set of requests under fixed settings, one at a time.
//
// Assumes: the settings are valid data of the types of systemConfiguration.qnt; request ids are distinct;
// staticTenantResolution.qnt's and hostTenantResolution.qnt's guarantees.
// Guarantees: `tenantResolution` is total and deterministic and returns a result; static mode never returns NotFound;
// host mode selects the tenant the host names and answers NotFound for an unmatched host; an answer never changes once
// given.
//
// Covers: dispatch on the resolution mode, both modes; requests answered one at a time in any order, with two requests
// that may name the same host.
// Leaves out: host parsing, case, ports and the base hostname, any tenant file and tenant files changing at runtime,
// the HTTP 404 mapping and the missing-page experience (PREETS-TENANT-005 AC3 and AC4), PREETS-TENANT-004,
// PREETS-TENANT-006 and PREETS-INFRA-001.
// Cites: PREETS-TENANT-003 AC1, PREETS-TENANT-003 AC3, PREETS-TENANT-005 AC1, PREETS-TENANT-005 AC2,
// PREETS-TENANT-005 AC5.
module tenantResolutionInterface {
  import tenant.* from "./tenant"
  import request.* from "../request"
  import systemConfiguration.* from "../systemConfiguration"
  import staticTenantResolutionInterface.* from "./staticTenantResolution"
  import hostTenantResolutionInterface.* from "./hostTenantResolution"

  // The result the settings give a request. Static mode ignores the request, so it is host-free by construction.
  pure def tenantResolution(settings: SystemSettings, r: Request): Result =
    match settings.mode {
      | StaticMode(alias) => Selected(staticResolution(alias))
      | HostMode => hostResolution(r)
    }
}

// Tenant resolution answering requests under fixed settings, each request once, so the answers can be checked on every
// state. A stateful, parameterised module, so it stays in the file of the runnable model that instantiates it.
module tenantResolutionModel {
  import tenant.* from "./tenant"
  import request.* from "../request"
  import systemConfiguration.* from "../systemConfiguration"
  import tenantResolutionInterface.* from "./tenantResolution"

  // A request's answer: not yet resolved, or the result.
  type Answer =
    | Pending
    | Answered(Result)

  // The system settings, fixed for the run.
  const Settings: SystemSettings

  // The requests of the run.
  const Requests: Set[Request]

  // The answer of each request, by its id.
  var answers: RequestId -> Answer

  // The answers of the state before; a ghost variable that only answeredOnce reads.
  var previous: RequestId -> Answer

  action init = all {
    answers' = Requests.map(r => r.id).mapBy(_ => Pending),
    previous' = Requests.map(r => r.id).mapBy(_ => Pending),
  }

  // Resolve one request that has no answer yet.
  action resolve = {
    val unanswered = Requests.filter(r => answers.get(r.id) == Pending)
    all {
      unanswered != Set(),
      nondet r = unanswered.oneOf()
      all {
        answers' = answers.set(r.id, Answered(tenantResolution(Settings, r))),
        previous' = answers,
      },
    }
  }

  // Every request is answered: nothing changes any more.
  action finished = all {
    Requests.forall(r => answers.get(r.id) != Pending),
    answers' = answers,
    previous' = answers,
  }

  action step = any {
    resolve,
    finished,
  }

  // The answer of a request, when it has one.
  def isAnswered(r: Request, result: Result): bool = answers.get(r.id) == Answered(result)

  // PREETS-TENANT-003 AC1, PREETS-TENANT-005 AC1, PREETS-TENANT-005 AC2: in host mode an answered request is
  // Selected(a) exactly when its host is TenantHost(a), and NotFound exactly when its host is UnmatchedHost.
  invariant hostModeFollowsHost =
    match Settings.mode {
      | StaticMode(_) => true
      | HostMode =>
        Requests.forall(r =>
          match answers.get(r.id) {
            | Pending => true
            | Answered(result) =>
              match r.host {
                | TenantHost(a) => result == Selected(a)
                | UnmatchedHost => result == NotFound
              }
          }
        )
    }

  // PREETS-TENANT-003 AC1, PREETS-TENANT-003 AC3, PREETS-TENANT-005 AC2: no substitution; a selected tenant is the
  // host's tenant in host mode, and the static alias in static mode.
  invariant noSubstitution =
    Requests.forall(r =>
      match answers.get(r.id) {
        | Pending => true
        | Answered(result) =>
          match result {
            | NotFound => true
            | Selected(a) =>
              match Settings.mode {
                | StaticMode(staticAlias) => a == staticAlias
                | HostMode => r.host == TenantHost(a)
              }
          }
      }
    )

  // PREETS-TENANT-003 AC3, PREETS-TENANT-005 AC5: static mode ignores the host; every answered request is the static
  // alias, whatever its host, including an UnmatchedHost.
  invariant staticModeIgnoresHost =
    match Settings.mode {
      | StaticMode(staticAlias) =>
        Requests.forall(r =>
          match answers.get(r.id) {
            | Pending => true
            | Answered(result) => result == Selected(staticAlias)
          }
        )
      | HostMode => true
    }

  // technical: an answer never changes once given.
  invariant answeredOnce =
    Requests.forall(r => previous.get(r.id) == Pending or answers.get(r.id) == previous.get(r.id))

  // technical: two requests with the same host are answered the same way.
  observation sameHostAnsweredSame =
    Requests.exists(r1 =>
      Requests.exists(r2 =>
        and {
          r1.id != r2.id,
          r1.host == r2.host,
          answers.get(r1.id) != Pending,
          answers.get(r1.id) == answers.get(r2.id),
        }
      )
    )
}

// Tenant resolution checked on its own: run in static mode over four requests, and tested over two aliases.
module tenantResolution {
  import tenant.* from "./tenant"
  import request.* from "../request"
  import systemConfiguration.* from "../systemConfiguration"
  import staticTenantResolutionInterface.* from "./staticTenantResolution"
  import hostTenantResolutionInterface.* from "./hostTenantResolution"
  import tenantResolutionInterface.* from "./tenantResolution"

  // Two tenants' hosts, the first tenant's host again, and a host that matches no tenant.
  val Reqs: Set[Request] = Set(
    { id: ReqId(1), host: TenantHost(Tenant(1)) },
    { id: ReqId(2), host: TenantHost(Tenant(2)) },
    { id: ReqId(3), host: TenantHost(Tenant(1)) },
    { id: ReqId(4), host: UnmatchedHost },
  )

  import tenantResolutionModel(Settings = { mode: StaticMode(Tenant(1)) }, Requests = Reqs).* from "./tenantResolution"

  // The aliases the tests draw from.
  val Aliases: Set[Alias] = Set(Tenant(1), Tenant(2))

  // PREETS-TENANT-003 AC3 and PREETS-TENANT-005 AC5: in static mode, tenant resolution is static resolution of the
  // configured alias, whatever the request's host.
  run staticModeIgnoresHostTest =
    assert(
      Aliases.forall(a =>
        Reqs.forall(r => tenantResolution({ mode: StaticMode(a) }, r) == Selected(staticResolution(a)))
      )
    )

  // PREETS-TENANT-003 AC1: in host mode, tenant resolution is host resolution of the request.
  run hostModeDispatchesToHostResolutionTest =
    assert(Reqs.forall(r => tenantResolution({ mode: HostMode }, r) == hostResolution(r)))

  // PREETS-TENANT-003 AC3: every request of a run in static mode selects the configured alias.
  run runAnswersEveryRequestTest =
    init
      .then(resolve)
      .then(resolve)
      .then(resolve)
      .then(resolve)
      .expect(Reqs.forall(r => isAnswered(r, Selected(Tenant(1)))))

  // PREETS-TENANT-005 AC5: a request with an unmatched host still selects the static alias in static mode.
  // PREETS-TENANT-003 AC3: static mode never returns NotFound.
  observation unmatchedHostSelectedInStaticMode =
    Requests.exists(r =>
      and {
        r.host == UnmatchedHost,
        isAnswered(r, Selected(Tenant(1))),
      }
    )
}
