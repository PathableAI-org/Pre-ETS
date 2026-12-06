// The request types: what a component that handles a request reads from it. A type-only library: no const, no var and
// no action. `check` typechecks it, and the runnable models that import it check the rest. A request is not specific to
// tenancy, so it sits at the top level beside systemConfiguration.qnt; later components add fields to Request or key
// their own maps by RequestId.
//
// Assumes: whether a request's host matches a tenant is fixed for a run, so tenant files do not change between
// requests.
//
// Covers: a request's identity and its host.
// Leaves out: host parsing, case, ports and the base hostname, tenant files and their changing at runtime, and every
// other part of a request.
// Cites: no requirement.
module request {
  import tenant.* from "./multi-tenancy/tenant"

  // A request's identity: an opaque symbol that distinguishes requests. Models compare ids only for equality and
  // never read the number inside; only check modules name concrete ids, such as ReqId(1). The constructor is ReqId,
  // not RequestId, because Quint rejects a constructor with the same name as its type.
  type RequestId = ReqId(int)

  // The host a request names, as far as tenant resolution can tell. TenantHost(a): the host names tenant `a`, and `a`
  // has a tenant file. UnmatchedHost covers everything else: an unknown alias, a missing tenant file, a host outside
  // the pattern, a malformed host and a missing host.
  type RequestHost =
    | TenantHost(Alias)
    | UnmatchedHost

  // A request; a record so later components can add fields.
  type Request = { id: RequestId, host: RequestHost }
}
