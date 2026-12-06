// Tenant resolution: how the system settings select the tenant for a request. This protocol only selects the
// resolution method for the configured mode: static mode to the static tenant resolution protocol, which ignores the
// request, and host mode to the host tenant resolution protocol, which reads the request's host. There is no
// process-wide current tenant. Other components import tenantResolutionInterface, which is stateless: no const, no var,
// no action and no invariant. The `tenantResolution` module at the end is a runnable model of the dispatch: the
// settings are chosen once, in static mode or host mode, and each step resolves another request.
//
// Assumes: the settings are valid data of the types of systemConfiguration.qnt and never change in a run;
// staticTenantResolution.qnt's and hostTenantResolution.qnt's guarantees.
// Guarantees: `tenantResolution` is total and deterministic and returns a result; static mode never returns NotFound;
// host mode selects the tenant the host names and answers NotFound for an unmatched host.
//
// Covers: dispatch on the resolution mode, both modes.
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

// Tenant resolution run on its own: the settings are chosen once, in static mode or host mode, and each step resolves
// another request, drawn from two different tenants' hosts and an unmatched host.
module tenantResolution {
  import tenant.* from "./tenant"
  import request.* from "../request"
  import systemConfiguration.* from "../systemConfiguration"
  import staticTenantResolutionInterface.* from "./staticTenantResolution"
  import hostTenantResolutionInterface.* from "./hostTenantResolution"
  import tenantResolutionInterface.* from "./tenantResolution"

  // The hosts a step draws from: two different tenants' hosts and a host that matches no tenant. A request is drawn as
  // a host with an identity.
  val Hosts: Set[RequestHost] = Set(TenantHost(Tenant(1)), TenantHost(Tenant(2)), UnmatchedHost)

  // The settings a run may have: static mode naming the first tenant, or host mode.
  val SettingsChoices: Set[SystemSettings] = Set({ mode: StaticMode(Tenant(1)) }, { mode: HostMode })

  // The system settings, chosen at init and never changed.
  var settings: SystemSettings

  // The request being resolved.
  var current: Request

  // Its result.
  var result: Result

  // The first request, under settings chosen now.
  action init = {
    nondet s = SettingsChoices.oneOf()
    nondet n = Set(1, 2, 3).oneOf()
    nondet h = Hosts.oneOf()
    val r: Request = { id: ReqId(n), host: h }
    all {
      settings' = s,
      current' = r,
      result' = tenantResolution(s, r),
    }
  }

  // Resolve another request under the same settings. Always enabled, so the model never deadlocks.
  action step = {
    nondet n = Set(1, 2, 3).oneOf()
    nondet h = Hosts.oneOf()
    val r: Request = { id: ReqId(n), host: h }
    all {
      settings' = settings,
      current' = r,
      result' = tenantResolution(settings, r),
    }
  }

  // PREETS-TENANT-003 AC1, PREETS-TENANT-003 AC3, PREETS-TENANT-005 AC2, PREETS-TENANT-005 AC5: in host mode the
  // result is host resolution of the request, and in static mode it is static resolution of the configured alias.
  invariant dispatchesOnMode =
    match settings.mode {
      | StaticMode(alias) => result == Selected(staticResolution(alias))
      | HostMode => result == hostResolution(current)
    }

  // PREETS-TENANT-005 AC1: NotFound is reached in host mode.
  observation notFoundReachedInHostMode = and {
    settings.mode == HostMode,
    result == NotFound,
  }

  // PREETS-TENANT-005 AC5: a request with an unmatched host is selected in static mode.
  observation unmatchedHostSelectedInStaticMode =
    match settings.mode {
      | StaticMode(alias) =>
        and {
          current.host == UnmatchedHost,
          result == Selected(alias),
        }
      | HostMode => false
    }

  // The aliases the tests draw from.
  val Aliases: Set[Alias] = Set(Tenant(1), Tenant(2))

  // PREETS-TENANT-003 AC3 and PREETS-TENANT-005 AC5: in static mode, tenant resolution is static resolution of the
  // configured alias, whatever the request's host.
  run staticModeIgnoresHostTest =
    assert(
      Aliases.forall(a =>
        Hosts.forall(h =>
          tenantResolution({ mode: StaticMode(a) }, { id: ReqId(1), host: h }) == Selected(staticResolution(a))
        )
      )
    )

  // PREETS-TENANT-003 AC1: in host mode, tenant resolution is host resolution of the request.
  run hostModeDispatchesToHostResolutionTest =
    assert(
      Hosts.forall(h =>
        tenantResolution({ mode: HostMode }, { id: ReqId(1), host: h }) == hostResolution({ id: ReqId(1), host: h })
      )
    )
}
