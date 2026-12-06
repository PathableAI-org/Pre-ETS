// The host tenant resolution protocol: in host mode the tenant is the one the request's host names. A host that names a
// tenant with a tenant file selects that tenant; every other host selects none. Other components import
// hostTenantResolutionInterface, which is stateless: no const, no var, no action and no invariant. The
// `hostTenantResolution` module at the end is a small runnable model of the protocol: it resolves one request at a
// time, drawn from requests with two different tenants' hosts and an unmatched host.
//
// Assumes: whether a request's host matches a tenant is fixed for a run (see request.qnt).
// Guarantees: `hostResolution` is total and deterministic, selects exactly the tenant the host names, and answers
// NotFound exactly for an unmatched host.
//
// Covers: selecting the tenant from the request host.
// Leaves out: static mode, host parsing, case, ports and the base hostname, any tenant file and its changing at runtime, the HTTP
// 404 mapping and the missing-page experience (PREETS-TENANT-005 AC3 and AC4), PREETS-TENANT-004 and
// PREETS-TENANT-006.
// Cites: PREETS-TENANT-003 AC1, PREETS-TENANT-005 AC1, PREETS-TENANT-005 AC2.
module hostTenantResolutionInterface {
  import tenant.* from "./tenant"
  import request.* from "../request"

  // The result for a request: the tenant its host names, or NotFound when the host matches none.
  pure def hostResolution(r: Request): Result =
    match r.host {
      | TenantHost(alias) => Selected(alias)
      | UnmatchedHost => NotFound
    }
}

// Host tenant resolution run on its own: each step resolves another request, drawn from two different tenants' hosts
// and an unmatched host. The properties are invariants of the one request and its result.
module hostTenantResolution {
  import tenant.* from "./tenant"
  import request.* from "../request"
  import hostTenantResolutionInterface.* from "./hostTenantResolution"

  // The hosts a step draws from: two different tenants' hosts and a host that matches no tenant. A request is drawn as
  // a host with an identity.
  val Hosts: Set[RequestHost] = Set(TenantHost(Tenant(1)), TenantHost(Tenant(2)), UnmatchedHost)

  // The request being resolved.
  var current: Request

  // Its result.
  var result: Result

  // The first request.
  action init = {
    nondet n = Set(1, 2, 3).oneOf()
    nondet h = Hosts.oneOf()
    val r: Request = { id: ReqId(n), host: h }
    all {
      current' = r,
      result' = hostResolution(r),
    }
  }

  // Resolve another request. Always enabled, so the model never deadlocks.
  action step = {
    nondet n = Set(1, 2, 3).oneOf()
    nondet h = Hosts.oneOf()
    val r: Request = { id: ReqId(n), host: h }
    all {
      current' = r,
      result' = hostResolution(r),
    }
  }

  // PREETS-TENANT-003 AC1, PREETS-TENANT-005 AC1, PREETS-TENANT-005 AC2: the result is Selected(a) exactly when the
  // host is TenantHost(a), and NotFound exactly when it is UnmatchedHost, so it never substitutes a tenant.
  invariant resultFollowsHost =
    match current.host {
      | TenantHost(a) => result == Selected(a)
      | UnmatchedHost => result == NotFound
    }

  // The aliases the tests draw from.
  val Aliases: Set[Alias] = Set(Tenant(1), Tenant(2))

  // PREETS-TENANT-003 AC1: two different tenants' hosts select different tenants.
  run differentTenantsSelectDifferentTenantsTest =
    assert(
      hostResolution({ id: ReqId(1), host: TenantHost(Tenant(1)) })
        != hostResolution({ id: ReqId(2), host: TenantHost(Tenant(2)) })
    )

  // technical: two requests with the same host get the same result.
  run sameHostSameResultTest =
    assert(
      Aliases.forall(a =>
        hostResolution({ id: ReqId(1), host: TenantHost(a) }) == hostResolution({ id: ReqId(2), host: TenantHost(a) })
      )
        and hostResolution({ id: ReqId(1), host: UnmatchedHost }) == hostResolution({ id: ReqId(2), host: UnmatchedHost })
    )

  // PREETS-TENANT-003 AC1 and PREETS-TENANT-005 AC2: a host that names a tenant selects exactly that tenant.
  run tenantHostSelectsItsTenantTest =
    assert(Aliases.forall(a => hostResolution({ id: ReqId(1), host: TenantHost(a) }) == Selected(a)))

  // PREETS-TENANT-005 AC1: a host that matches no tenant selects none.
  run unmatchedHostIsNotFoundTest =
    assert(hostResolution({ id: ReqId(1), host: UnmatchedHost }) == NotFound)
}
