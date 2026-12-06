// The host tenant resolution protocol: in host mode the tenant is the one the request's host names. A host that names a
// tenant with a tenant file selects that tenant; every other host selects none. Other components import
// hostTenantResolutionInterface; the `hostTenantResolution` module at the end checks it. The module is stateless: no
// const, no var, no action and no invariant.
//
// Assumes: whether a request's host matches a tenant is fixed for a run (see request.qnt).
// Guarantees: `hostResolution` is total and deterministic, selects exactly the tenant the host names, and answers
// NotFound exactly for an unmatched host.
//
// Covers: selecting the tenant from the request host.
// Leaves out: host parsing, case, ports and the base hostname, any tenant file and its changing at runtime, the HTTP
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

// Host tenant resolution checked on its own, over two aliases.
module hostTenantResolution {
  import tenant.* from "./tenant"
  import request.* from "../request"
  import hostTenantResolutionInterface.* from "./hostTenantResolution"

  // The aliases the tests draw from.
  val Aliases: Set[Alias] = Set(Tenant(1), Tenant(2))

  // PREETS-TENANT-003 AC1 and PREETS-TENANT-005 AC2: a host that names a tenant selects exactly that tenant.
  run tenantHostSelectsItsTenantTest =
    assert(Aliases.forall(a => hostResolution({ id: ReqId(1), host: TenantHost(a) }) == Selected(a)))

  // PREETS-TENANT-005 AC1: a host that matches no tenant selects none.
  run unmatchedHostIsNotFoundTest =
    assert(hostResolution({ id: ReqId(1), host: UnmatchedHost }) == NotFound)
}
