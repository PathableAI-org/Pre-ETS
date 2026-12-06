// Tenant resolution in host mode, run over four requests: two different tenants' hosts, the first tenant's host again,
// and a host that matches no tenant. The model is tenantResolutionModel of tenantResolution.qnt, run here in host
// mode; its own header holds the assumes, guarantees, covers and leaves out.
//
// Covers: host mode, requests answered one at a time in any order.
// Leaves out: static mode (tenantResolution.qnt), host parsing, case, ports and the base hostname, any tenant file and
// tenant files changing at runtime, the HTTP 404 mapping and the missing-page experience (PREETS-TENANT-005 AC3 and
// AC4).
// Cites: PREETS-TENANT-003 AC1, PREETS-TENANT-005 AC1, PREETS-TENANT-005 AC2.
module tenantResolutionHostMode {
  import tenant.* from "./tenant"
  import request.* from "../request"
  import systemConfiguration.* from "../systemConfiguration"
  import tenantResolutionInterface.* from "./tenantResolution"

  // Two tenants' hosts, the first tenant's host again, and a host that matches no tenant.
  val Reqs: Set[Request] = Set(
    { id: ReqId(1), host: TenantHost(Tenant(1)) },
    { id: ReqId(2), host: TenantHost(Tenant(2)) },
    { id: ReqId(3), host: TenantHost(Tenant(1)) },
    { id: ReqId(4), host: UnmatchedHost },
  )

  import tenantResolutionModel(Settings = { mode: HostMode }, Requests = Reqs).* from "./tenantResolution"

  // PREETS-TENANT-003 AC1 and PREETS-TENANT-005 AC2: in host mode a request selects the tenant its host names.
  run hostModeSelectsHostTenantTest =
    init
      .then(resolve)
      .then(resolve)
      .then(resolve)
      .then(resolve)
      .expect(
        Reqs.forall(r =>
          match r.host {
            | TenantHost(a) => isAnswered(r, Selected(a))
            | UnmatchedHost => isAnswered(r, NotFound)
          }
        )
      )

  // Whether the request is answered with a tenant.
  def isSelected(r: Request): bool =
    match answers.get(r.id) {
      | Pending => false
      | Answered(result) =>
        match result {
          | Selected(_) => true
          | NotFound => false
        }
    }

  // PREETS-TENANT-003 AC1: two requests are answered with different tenants.
  observation differentTenantsSelected =
    Requests.exists(r1 =>
      Requests.exists(r2 =>
        and {
          isSelected(r1),
          isSelected(r2),
          answers.get(r1.id) != answers.get(r2.id),
        }
      )
    )

  // PREETS-TENANT-005 AC1: NotFound is reached in host mode.
  observation notFoundReached = Requests.exists(r => isAnswered(r, NotFound))
}
