---
title: Request pipeline
---

# Request pipeline: which evidence each stage needs and gives

This is the one pipeline every request to Pre-ETS passes through, shared by every spec here. An ordering rule is stated
as evidence: a stage that must come after another needs something only the earlier stage gives. A feature adds its rows
to these tables in the same pull request as its spec, and the whole table is checked again.

The pipeline's own claims, such as SPEC-PIPE-002, are in the [spec index](README.md#pipeline-claims). The claims about
the tenant rows are in [tenant_resolution/README.md](tenant_resolution/README.md), those about the admission rows in
[session_admission/README.md](session_admission/README.md), and those about the sign-in rows in
[sign_in/README.md](sign_in/README.md). The pipeline that gives started deployment, its root evidence here, is
[startup.md](startup.md). The settings each stage uses are checked in the composition file
[system/start.md](system/start.md), where every feature's settings meet, and its claims are in the
[process start claims](README.md#process-start-claims).

These tables define their own words. A **stage** is one step of the pipeline; it needs one piece of **evidence** and
gives one. A **handler** answers a request and accepts one piece of evidence. Each evidence name, such as raw request,
selected alias, resolved tenant, admitted session or started deployment, means what the stage that gives it has
established. Started deployment is this pipeline's root evidence: no stage here gives it, because [startup.md](startup.md) does,
and this file opens that one and adds its evidence and stages to startup's, so the checks here see both tables. A
request's final evidence is the evidence its handler accepts.

| Stage                        | Needs                | Gives                | Fails with                                        |
| ---------------------------- | -------------------- | -------------------- | ------------------------------------------------- |
| Receive request              | Started deployment   | Raw request          | none                                              |
| Select tenant                | Raw request          | Selected alias       | Tenant not found                                  |
| Take tenant configuration    | Selected alias       | Resolved tenant      | Tenant not found or configuration failure         |
| Admit session                | Resolved tenant      | Admitted session     | Forbidden, unauthenticated or session unavailable |
| Match sign-in transaction    | Resolved tenant      | Matched transaction  | Denied or unavailable                             |
| Consume sign-in transaction  | Matched transaction  | Consumed transaction | Denied or unavailable                             |
| Confirm fresh authentication | Consumed transaction | Fresh authentication | Denied or unavailable                             |
| Establish session            | Fresh authentication | Established session  | Unavailable                                       |

Failure policy: first failure. Each failing stage ends the request there, as the bullets below say.

- **Select tenant** selects the tenant alias (SPEC-TENANT-019, SPEC-TENANT-024, SPEC-TENANT-025, SPEC-TENANT-002), or ends the request as tenant not
  found.
- **Take tenant configuration** takes the selected alias's tenant configuration from the configuration cache, or
  reads its tenant file when no cached configuration remains, as
  [tenant_resolution/cache.md](tenant_resolution/cache.md) says. It gives a resolved tenant or ends the request as
  tenant not found or configuration failure, as the outcome table in
  [tenant_resolution/outcomes.md](tenant_resolution/outcomes.md) says.
- **Admit session** compares the request's session with its resolved tenant and gives an admitted session, an
  authenticated user in that tenant, or ends the request as forbidden, unauthenticated or session unavailable, as the outcome table in
  [session_admission/admission.md](session_admission/admission.md) says. It needs a resolved tenant, so a session
  never stands in for tenant resolution.
- **Match sign-in transaction** finds the sign-in transaction a callback names and checks that it began in the
  callback's browser under its resolved tenant, or ends the callback denied or unavailable, as the outcome table in
  [sign_in/callback.md](sign_in/callback.md) says. It needs a resolved tenant, so a sign-in transaction is held to
  the tenant it began under across the redirect, and it changes nothing, so a callback from another browser or tenant
  leaves the transaction for the browser that started it.
- **Consume sign-in transaction** consumes the matched transaction while it is still live, or ends the callback
  denied or unavailable, as [sign_in/transactions.md](sign_in/transactions.md) says.
- **Confirm fresh authentication** checks the identity provider's answer and its ID token against the consumed
  transaction, as [sign_in/rules.md](sign_in/rules.md) says, or ends the callback denied or unavailable.
- **Establish session** writes the new session for the ID token's user and the transaction's tenant, and ends the
  valid session the request carried.

| Handler                                       | Accepts             | Resource  |
| --------------------------------------------- | ------------------- | --------- |
| Protected pages, actions, protected endpoints | Admitted session    | Protected |
| Sign-in, recovery, test routes, logout        | Resolved tenant     | Public    |
| Sign-in completion                            | Established session | Public    |
| Assets, health checks                         | Raw request         | Public    |

The first three rows' handlers are tenant-dependent; so is any data lookup, since the tenant decides which tenant's data
it reads. Assets are the content-hashed build output. The last row's handlers are tenant-independent only while their
behavior needs no tenant: one that varies by tenant moves to the second row. Any other framework request is a
protected endpoint until it is designated public, and so takes an admitted session, and the tenant resolution that
leads to it.

A handler is protected unless it is designated public. Every handler outside the designated list accepts an admitted
session, so a new handler added without a designation fails the check below until it does.
[session_admission/rules.md](session_admission/rules.md) names the resources each public handler stands for.

```alloy
module pipeline
open startup

one sig RawRequest, SelectedAlias, ResolvedTenant,
  AdmittedSession, MatchedTransaction, ConsumedTransaction, FreshAuthentication, EstablishedSession extends Evidence {}

one sig ReceiveRequest extends Stage {} { needs = StartedDeployment and gives = RawRequest }
one sig SelectTenant extends Stage {} { needs = RawRequest and gives = SelectedAlias }
one sig TakeTenantConfiguration extends Stage {} { needs = SelectedAlias and gives = ResolvedTenant }
one sig AdmitSession extends Stage {} { needs = ResolvedTenant and gives = AdmittedSession }
one sig MatchSignInTransaction extends Stage {} { needs = ResolvedTenant and gives = MatchedTransaction }
one sig ConsumeSignInTransaction extends Stage {} { needs = MatchedTransaction and gives = ConsumedTransaction }
one sig ConfirmFreshAuthentication extends Stage {} { needs = ConsumedTransaction and gives = FreshAuthentication }
one sig EstablishSession extends Stage {} { needs = FreshAuthentication and gives = EstablishedSession }

abstract sig Handler { accepts: one Evidence }
abstract sig TenantDependent, TenantIndependent extends Handler {}
one sig ProtectedPages, Actions, ProtectedEndpoints extends TenantDependent {} { accepts = AdmittedSession }
one sig SignIn, Recovery, TestRoutes, Logout extends TenantDependent {} { accepts = ResolvedTenant }
one sig SignInCompletion extends TenantDependent {} { accepts = EstablishedSession }
one sig Assets, HealthChecks extends TenantIndependent {} { accepts = RawRequest }

fun designatedPublic: set Handler { SignIn + SignInCompletion + Recovery + TestRoutes + Logout + Assets + HealthChecks }
```

## Claims

SPEC-TENANT-007 is two conditions on the table. The second line says every tenant-dependent handler accepts a
resolved tenant or something only it leads to. The first line makes a resolved tenant mean one tenant resolution gave:
no path from a raw request reaches it without selecting a tenant, so a stage that hands one out some other way fails
the check.

```alloy
-- SPEC-TENANT-007
assert tenantDependentNeedsResolvedTenant {
  ResolvedTenant not in RawRequest.^(flow - (Evidence -> SelectedAlias))
  all h: TenantDependent | h.accepts in ResolvedTenant.*flow
}
-- SPEC-TENANT-007
check tenantDependentNeedsResolvedTenant
```

SPEC-TENANT-010: a handler waits on tenant resolution when it accepts something resolution leads to.
`SelectedAlias.*flow` is the selected alias and everything after it.

```alloy
-- SPEC-TENANT-010
assert tenantIndependentSkipsResolution {
  all h: TenantIndependent | h.accepts not in SelectedAlias.*flow
}
-- SPEC-TENANT-010
check tenantIndependentSkipsResolution
```

SPEC-PIPE-001: in the second line, `Evidence - Stage.gives` is every root evidence, the evidence no stage gives, and
`flow - (Evidence -> StartedDeployment)` removes every step into a started deployment, so what it still reaches from a
root, the root included, is reachable without starting the deployment, and no handler may accept any of it. A handler
that accepts valid system configuration or evidence no stage gives, or a stage that gives a raw request from anything
but a started deployment, fails the second line. The first line adds that a handler accepts nothing a started
deployment does not lead to, so a handler on a stage cycle no root reaches, or one that accepts a started deployment
itself, fails it. In the third line, `flow - (Evidence -> ValidSystemConfiguration)` removes every step into valid
system configuration, so what it still reaches from any root, the root included, is reachable without validating it,
and no handler may accept any of it. A stage that gives a started deployment from a root other than system
configuration fails the third line. The flow joins the startup stages in [startup.md](startup.md) and the request stages
here. [startup.md](startup.md) holds the check that a started deployment itself is not reachable without valid system
configuration.

```alloy
-- SPEC-PIPE-001
assert servedOnlyAfterValidation {
  all h: Handler | h.accepts in StartedDeployment.^flow
  all h: Handler | h.accepts not in (Evidence - Stage.gives).*(flow - (Evidence -> StartedDeployment))
  all h: Handler | h.accepts not in (Evidence - Stage.gives).*(flow - (Evidence -> ValidSystemConfiguration))
}
-- SPEC-PIPE-001
check servedOnlyAfterValidation
```

SPEC-PIPE-002: a started deployment is not reachable from a selected alias, so no stage that needs anything tenant
resolution gives is on the way to it. A startup stage that needed a selected alias, or anything after it, fails the
check, because starting would then wait on a request.

```alloy
-- SPEC-PIPE-002
assert startNeedsNoTenant { StartedDeployment not in SelectedAlias.*flow }
-- SPEC-PIPE-002
check startNeedsNoTenant
```

SPEC-SESSION-001: an admitted session is what admission gave only if admit session is the one stage that gives it.
Every handler outside the designated list then accepts an admitted session or something only it leads to, so no such
handler runs for a request admission did not admit.

```alloy
-- SPEC-SESSION-001
assert protectedNeedsAdmission {
  gives.AdmittedSession = AdmitSession
  all h: Handler - designatedPublic | h.accepts in AdmittedSession.*flow
}
-- SPEC-SESSION-001
check protectedNeedsAdmission
```

SPEC-SESSION-002: `flow - (Evidence -> ResolvedTenant)` removes every step into a resolved tenant, so no admitted
session is reachable from a raw request without one. A resolved tenant means tenant resolution gave it by the first
line of SPEC-TENANT-007's check, so together they say admission always follows tenant resolution.

```alloy
-- SPEC-SESSION-002
assert admissionNeedsResolvedTenant {
  AdmittedSession not in RawRequest.^(flow - (Evidence -> ResolvedTenant))
}
-- SPEC-SESSION-002
check admissionNeedsResolvedTenant
```

SPEC-SESSION-021: an established session is what establishing gave only if establish session is the one stage that
gives it, and likewise for a consumed transaction and fresh authentication. `flow - (Evidence -> ConsumedTransaction)`
removes every step into a consumed transaction, so no established session is reachable from a raw request without
one, and the same for fresh authentication. A stage that established a session straight from a resolved tenant, or
from a consumed transaction without confirming fresh authentication, fails the check.

```alloy
-- SPEC-SESSION-021
assert establishedNeedsConsumedTransactionAndFreshness {
  gives.EstablishedSession = EstablishSession
  gives.ConsumedTransaction = ConsumeSignInTransaction
  gives.FreshAuthentication = ConfirmFreshAuthentication
  EstablishedSession not in RawRequest.^(flow - (Evidence -> ConsumedTransaction))
  EstablishedSession not in RawRequest.^(flow - (Evidence -> FreshAuthentication))
}
-- SPEC-SESSION-021
check establishedNeedsConsumedTransactionAndFreshness
```

SPEC-SESSION-040: match sign-in transaction is the one stage that gives a matched transaction, and no consumed
transaction is reachable from a raw request without one, so a stage that consumed a transaction before checking its
browser and tenant fails the check.

```alloy
-- SPEC-SESSION-040
assert consumedOnlyAfterMatch {
  gives.MatchedTransaction = MatchSignInTransaction
  ConsumedTransaction not in RawRequest.^(flow - (Evidence -> MatchedTransaction))
}
-- SPEC-SESSION-040
check consumedOnlyAfterMatch
```

## Witnesses

Every handler accepts evidence some path from system configuration produces, so the claims are not true of a pipeline
that serves nothing.

```alloy
-- SPEC-TENANT-007, SPEC-PIPE-001, SPEC-PIPE-002, SPEC-TENANT-010, SPEC-SESSION-001, SPEC-SESSION-002, SPEC-SESSION-021, SPEC-SESSION-040
run everyHandlerReachable { all h: Handler | h.accepts in SystemConfiguration.^flow }
```
