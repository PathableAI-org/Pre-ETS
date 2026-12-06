// Tenant resolution: how the system settings select the tenant. It dispatches on the resolution mode of the settings;
// in this version the only mode is static, so it always dispatches to the static tenant resolution protocol. There is
// no process-wide current tenant. Other components import tenantResolutionInterface; the `tenantResolution` module at
// the end checks it.
//
// The module is stateless: no const, no var, no action and no invariant.
//
// Assumes: the settings are valid data of the types of systemConfiguration.qnt; staticTenantResolution.qnt's
// guarantees.
// Guarantees: `tenantResolution` is total and deterministic, and selects the alias the resolution mode names.
//
// Covers: dispatch on the resolution mode, to static resolution.
// Leaves out: host mode, requests and their hosts, concurrency between requests, an alias with no tenant file and any
// tenant file, PREETS-TENANT-004, PREETS-TENANT-005 and PREETS-TENANT-006.
// Cites: PREETS-TENANT-003 AC3.
module tenantResolutionInterface {
  import tenant.* from "./tenant"
  import systemConfiguration.* from "../systemConfiguration"
  import staticTenantResolutionInterface.* from "./staticTenantResolution"

  // The tenant alias the settings select.
  pure def tenantResolution(settings: SystemSettings): Alias =
    match settings.mode {
      | StaticMode(alias) => staticResolution(alias)
    }
}

// Tenant resolution checked on its own, over two aliases.
module tenantResolution {
  import tenant.* from "./tenant"
  import systemConfiguration.* from "../systemConfiguration"
  import staticTenantResolutionInterface.* from "./staticTenantResolution"
  import tenantResolutionInterface.* from "./tenantResolution"

  // The aliases the tests draw from.
  val Aliases: Set[Alias] = Set(Tenant(1), Tenant(2))

  // PREETS-TENANT-003 AC3: in static mode, tenant resolution is static resolution of the configured alias.
  run staticModeDispatchesToStaticResolutionTest =
    assert(Aliases.forall(a => tenantResolution({ mode: StaticMode(a) }) == staticResolution(a)))
}
