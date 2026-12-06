// The static tenant resolution protocol: in static mode the tenant is the one alias the system settings name, for every
// request. Other components import staticTenantResolutionInterface, which is stateless: no const, no var, no action
// and no invariant. The `staticTenantResolution` module at the end is a small runnable model of the protocol: it
// resolves one request at a time, drawn from requests whose hosts include an unmatched host.
//
// Assumes: the static alias is valid data of the system settings (invalid settings prevent startup and are out of the
// model).
// Guarantees: `staticResolution` is total and deterministic, and resolves exactly the configured alias, never another;
// the result is that alias whatever the request's host, and is never NotFound.
//
// Covers: resolving the tenant from the configured static alias.
// Leaves out: host mode; the interface never reads a request or its host (it takes the alias, never a request); an
// alias with no tenant file and any tenant file; PREETS-TENANT-003 AC1, PREETS-TENANT-004, PREETS-TENANT-005 AC1 to AC4
// and PREETS-TENANT-006.
// Cites: PREETS-TENANT-003 AC3, PREETS-TENANT-005 AC5.
module staticTenantResolutionInterface {
  import tenant.* from "./tenant"

  // The tenant alias static resolution selects: the configured static alias itself.
  pure def staticResolution(staticAlias: Alias): Alias = staticAlias
}

// Static tenant resolution run on its own: each step resolves another request in a deployment whose static alias is
// the first tenant, drawn from requests whose hosts include an unmatched host.
module staticTenantResolution {
  import tenant.* from "./tenant"
  import request.* from "../request"
  import staticTenantResolutionInterface.* from "./staticTenantResolution"

  // The configured static alias.
  val StaticAlias: Alias = Tenant(1)

  // The hosts a step draws from: two different tenants' hosts and a host that matches no tenant. A request is drawn as
  // a host with an identity.
  val Hosts: Set[RequestHost] = Set(TenantHost(Tenant(1)), TenantHost(Tenant(2)), UnmatchedHost)

  // The request being resolved.
  var current: Request

  // Its result: the static alias, selected.
  var result: Result

  // The first request.
  action init = {
    nondet n = Set(1, 2, 3).oneOf()
    nondet h = Hosts.oneOf()
    val r: Request = { id: ReqId(n), host: h }
    all {
      current' = r,
      result' = Selected(staticResolution(StaticAlias)),
    }
  }

  // Resolve another request. Always enabled, so the model never deadlocks.
  action step = {
    nondet n = Set(1, 2, 3).oneOf()
    nondet h = Hosts.oneOf()
    val r: Request = { id: ReqId(n), host: h }
    all {
      current' = r,
      result' = Selected(staticResolution(StaticAlias)),
    }
  }

  // PREETS-TENANT-003 AC3 and PREETS-TENANT-005 AC5: the result is Selected of the static alias whatever the host,
  // including an UnmatchedHost, so it never substitutes a tenant and never returns NotFound. Here it holds by
  // construction, since the result is computed without the request; tenantResolution.qnt's dispatchesOnMode is the
  // check that fails if static mode ever reads the host.
  invariant staticAliasWhateverHost = result == Selected(StaticAlias)

  // The aliases the tests draw from.
  val Aliases: Set[Alias] = Set(Tenant(1), Tenant(2))

  // PREETS-TENANT-003 AC3: static resolution selects exactly the configured static alias.
  run staticResolutionSelectsConfiguredAliasTest = assert(Aliases.forall(a => staticResolution(a) == a))
}
