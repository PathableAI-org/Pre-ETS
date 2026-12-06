// The static tenant resolution protocol: in static mode the tenant is the one alias the system settings name, for every
// request. The module is stateless: no const, no var, no action and no invariant. Other components import
// staticTenantResolutionInterface; the `staticTenantResolution` module at the end checks it.
//
// Assumes: the static alias is valid data of the system settings (invalid settings prevent startup and are out of the
// model).
// Guarantees: `staticResolution` is total and deterministic, and resolves exactly the configured alias, never another.
//
// Covers: resolving the tenant from the configured static alias.
// Leaves out: host mode and anything about the request or its host (it takes the alias, never a request), an alias
// with no tenant file and any tenant file, PREETS-TENANT-003 AC1, PREETS-TENANT-004, PREETS-TENANT-005 and
// PREETS-TENANT-006.
// Cites: PREETS-TENANT-003 AC3.
module staticTenantResolutionInterface {
  import tenant.* from "./tenant"

  // The tenant alias static resolution selects: the configured static alias itself.
  pure def staticResolution(staticAlias: Alias): Alias = staticAlias
}

// Static tenant resolution checked on its own, over two aliases.
module staticTenantResolution {
  import tenant.* from "./tenant"
  import staticTenantResolutionInterface.* from "./staticTenantResolution"

  // The aliases the tests draw from.
  val Aliases: Set[Alias] = Set(Tenant(1), Tenant(2))

  // PREETS-TENANT-003 AC3: static resolution selects exactly the configured static alias.
  run staticResolutionSelectsConfiguredAliasTest = assert(Aliases.forall(a => staticResolution(a) == a))
}
