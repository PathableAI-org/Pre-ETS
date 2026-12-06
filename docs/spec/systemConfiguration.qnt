// Types for the states the system settings can be in. The system settings apply to every tenant and are read when the
// process starts; here, the resolution mode that decides how a request's tenant is selected. They are data that
// protocols read, never state of a protocol. This is not configuration.qnt's tenant configuration, which is one
// tenant's file and changes while the system runs.
//
// Static mode is the only resolution mode in this version: the deployment names one tenant alias. Invalid settings
// prevent startup, so no validity is modelled here or in any protocol.
//
// The module is stateless: no const, no var, no action, no property.
//
// Cites: no requirement.
module systemConfiguration {
  import tenant.* from "./multi-tenancy/tenant"

  // How the tenant is selected: always the one configured alias.
  type ResolutionMode =
    | StaticMode(Alias)

  // The system settings; a record so later iterations can add fields.
  type SystemSettings = { mode: ResolutionMode }
}
