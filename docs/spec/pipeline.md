---
title: Request pipeline
---

# Request pipeline: which evidence each stage needs and gives

This is the one pipeline every request to Pre-ETS passes through, shared by every spec here. An ordering rule is stated
as evidence: a stage that must come after another needs something only the earlier stage gives. A feature adds its rows
to these tables in the same pull request as its spec, and the whole table is checked again.

The pipeline's own claims, such as SPEC-PIPE-001, are in the [spec index](README.md#pipeline-claims). The claims about
the tenant rows are in [tenant_resolution/README.md](tenant_resolution/README.md), those about the admission rows in
[session_admission/README.md](session_admission/README.md), those about the sign-in rows in
[sign_in/README.md](sign_in/README.md), and those about the settings each stage uses in the
[system configuration claims](README.md#system-configuration-claims).

These tables define their own words. A **stage** is one step of the pipeline; it needs one piece of **evidence** and
gives one. A **handler** answers a request and accepts one piece of evidence. Each evidence name, such as raw request,
selected alias, resolved tenant, admitted session or started deployment, means what the stage that gives it has
established.

| Stage                         | Needs                      | Gives                      |
| ----------------------------- | -------------------------- | -------------------------- |
| Validate system configuration | System configuration       | Valid system configuration |
| Start deployment              | Valid system configuration | Started deployment         |
| Start telemetry               | Valid system configuration | Started telemetry          |
| Receive request               | Started deployment         | Raw request                |
| Select tenant                 | Raw request                | Selected alias             |
| Take tenant configuration     | Selected alias             | Resolved tenant            |
| Admit session                 | Resolved tenant            | Admitted session           |
| Match sign-in transaction     | Resolved tenant            | Matched transaction        |
| Consume sign-in transaction   | Matched transaction        | Consumed transaction       |
| Confirm fresh authentication  | Consumed transaction       | Fresh authentication       |
| Establish session             | Fresh authentication       | Established session        |

- **Validate system configuration** applies the [system configuration](model/system_configuration.md) rules to every
  feature's settings, and the deployment stops there when the system configuration is invalid, naming the settings
  SPEC-CONFIG-006 says and no value (SPEC-CONFIG-010). It judges values alone and never asks what a setting names
  (SPEC-CONFIG-008). What valid system configuration gives the stages after it is in the same rules.
- **Start deployment** starts serving only with valid system configuration, so a deployment with invalid settings
  never takes traffic and the deployment it would replace keeps serving.
- **Start telemetry** starts sending telemetry to the collector with what valid system configuration gives, as
  [telemetry's settings](model/telemetry.md) say. When it runs relative to Start deployment and Receive request, and
  what needs the started telemetry it gives, is not decided here.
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
open model/system_configuration as config
open model/tenancy
open sign_in/settings
open model/session_store
open model/telemetry

abstract sig Evidence {}
one sig SystemConfiguration, ValidSystemConfiguration, StartedDeployment, StartedTelemetry, RawRequest, SelectedAlias,
  ResolvedTenant, AdmittedSession, MatchedTransaction, ConsumedTransaction, FreshAuthentication, EstablishedSession
  extends Evidence {}

abstract sig Stage { needs: one Evidence, gives: one Evidence }
one sig ValidateSystemConfiguration extends Stage {} { needs = this/SystemConfiguration and gives = ValidSystemConfiguration }
one sig StartDeployment extends Stage {} { needs = ValidSystemConfiguration and gives = StartedDeployment }
one sig StartTelemetry extends Stage {} { needs = ValidSystemConfiguration and gives = StartedTelemetry }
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

fun flow: Evidence -> Evidence { ~needs.gives }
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

SPEC-PIPE-001: `flow - (Evidence -> ValidSystemConfiguration)` removes every step into valid system configuration, so
what it still reaches from system configuration is reachable without validating it, and no handler may accept that.

```alloy
-- SPEC-PIPE-001
assert servedOnlyAfterStart {
  all h: Handler | h.accepts not in this/SystemConfiguration.^(flow - (Evidence -> ValidSystemConfiguration))
}
-- SPEC-PIPE-001
check servedOnlyAfterStart
```

SPEC-PIPE-002: `SelectedAlias.*flow` is everything tenant resolution leads to, so a started deployment must not be in
it. A stage before start that needed a selected alias or a resolved tenant, such as one taking tenant configuration,
would put it there.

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

## Settings each stage requires and uses

Each stage after Validate system configuration requires some settings of the
[system configuration](model/system_configuration.md#every-setting-a-stage-uses) and uses others, as each feature's
contribution lists them in its stage table: [tenant resolution's](tenant_resolution/settings.md#the-stages-that-use-them),
[sign-in's](sign_in/settings.md#the-stages-that-use-it),
[the session store's](model/session_store.md#the-stages-that-use-them) and
[telemetry's](model/telemetry.md#the-stage-that-uses-them). This file opens every contribution, so it is
where the hand-over between them and the stages is checked. Here the table hangs off the pipeline's own stages. Select
tenant requires the resolution mode in every system configuration, and reads it even when it is not a known mode, to
tell that no mode's rule applies. Each contribution states its rules per setting, not per stage, so the checks below
compare two encodings of one design, and a wrong row in either breaks them.

```alloy
fun stageRequires[c: config/SystemConfiguration, st: Stage]: set Setting {
  (st = SelectTenant => Mode + (mode[c] = HostMode => BaseHostname else none)
                          + (mode[c] = StaticMode => StaticAlias else none) else none)
    + (st = TakeTenantConfiguration => ConfigurationDirectory else none)
    + (st in sessionStoreStages => SessionStoreAddress else none)
    + (st = StartTelemetry => CollectorEndpoint else none)
}

fun stageUses[c: config/SystemConfiguration, st: Stage]: set Setting {
  stageRequires[c, st]
    + (st = TakeTenantConfiguration => CacheLifetime else none)
    + (st in sessionStoreStages => SessionStorePassword else none)
    + (st = ConsumeSignInTransaction => SignInTransactionLifetime else none)
    + (st = StartTelemetry => CollectorHeaders else none)
}

fun sessionStoreStages: set Stage {
  AdmitSession + MatchSignInTransaction + ConsumeSignInTransaction + EstablishSession
}

fun usedByAStage[c: config/SystemConfiguration]: set Setting {
  { s: Setting | some st: Stage | s in stageUses[c, st] }
}

pred differOnlyInUnused[c, d: config/SystemConfiguration] {
  mode[c] = mode[d]
  all s: usedByAStage[c] | c.state[s] = d.state[s]
}
```

Every contribution keeps to the rules the producer's own checks of SPEC-CONFIG-006 assume: a setting is required or
used according to the values of the settings it depends on alone, and while one of them gives no value it is neither.
A contribution whose rule read another setting, or named the base hostname while the resolution mode is unknown, fails
this check.

```alloy
-- SPEC-CONFIG-006
check contributionsKeepToTheProducer { keepsToTheProducer } for 2
```

SPEC-CONFIG-013: every setting depends only on settings with its own setting owner, and is required or used according to
their values alone. Only this file opens every contribution, so only here can a setting that depends on another
setting owner's setting be seen. A base hostname required because of the session store password fails this check,
whether or not its contribution lists the password among the settings it depends on. Keeping each setting owner's
settings to itself lets each be read, and changed, without another's: changing a session store setting never makes a
tenant resolution setting needed. An operator would notice this choice. It is kept free to change, so that a later rule
may make one setting owner's setting needed because of another's, such as a session store password required only when
sign-in's transaction lifetime is set.

Each configuration check here runs for 2 because SPEC-CONFIG-001, 003, 006 and 013 compare system configurations in
pairs: two that differ only in an unused setting, or only in the value of a setting another depends on. One
configuration cannot show either difference, and no check compares more than two.

```alloy
-- SPEC-CONFIG-013
check settingsFollowOnlyTheirOwnOwner {
  all s: Setting | s.dependsOn.owner in s.owner
  followsWhatItDependsOn
} for 2

-- SPEC-CONFIG-013
run aDependencyDecidesWhetherRequired {
  some c, d: config/SystemConfiguration, s: Setting | some s.dependsOn and s in c.required and s not in d.required
} for 2
```

Valid system configuration leaves no stage without a setting it requires or with an invalid setting it uses, and gives
every stage each setting it uses.

```alloy
-- SPEC-CONFIG-004
check everyStageGetsItsSettings {
  all c: config/SystemConfiguration, st: Stage | valid[c] implies {
    all s: stageRequires[c, st] | c.state[s] != SettingUnset
    all s: stageUses[c, st] | c.state[s] != SettingInvalid
    all s: stageUses[c, st] | some c.given[s] or (c.state[s] = SettingUnset and no s.default)
  }
} for 2
```

Two system configurations that differ only in settings no stage uses are both valid or both invalid, and name the same
settings. What is named is read from this table: each setting a stage requires that is unset, and each setting a stage
uses that is invalid.

```alloy
-- SPEC-CONFIG-003
check unusedSettingNeverMakesInvalid {
  all c, d: config/SystemConfiguration | differOnlyInUnused[c, d] implies (valid[c] iff valid[d])
} for 2

-- SPEC-CONFIG-006
check namesReadFromTheStageTable {
  all c: config/SystemConfiguration | named[c] =
    { s: Setting | some st: Stage | s in stageRequires[c, st] and c.state[s] = SettingUnset }
    + { s: Setting | some st: Stage | s in stageUses[c, st] and c.state[s] = SettingInvalid }
  all c, d: config/SystemConfiguration | differOnlyInUnused[c, d] implies named[c] = named[d]
} for 2
```

Valid system configuration gives only settings some stage uses, so no stage is given a setting it does not use. That it
gives every setting a stage uses is checked under SPEC-CONFIG-004 above.

```alloy
-- SPEC-CONFIG-001
check unusedSettingIsNeverGiven {
  all c: config/SystemConfiguration | valid[c] implies c.given.univ in usedByAStage[c]
} for 2
```

SPEC-TELEMETRY-004: valid system configuration gives Start telemetry, through its row of the stage table, the
collector endpoint, and the collector headers exactly when they are set. A stage table that left the headers out of
Start telemetry, a contribution that gave the headers a default, or one that dropped headers that are set, fails this
check.

```alloy
-- SPEC-TELEMETRY-004
check startTelemetryGivenWhatIsSet {
  all c: config/SystemConfiguration | valid[c] implies {
    CollectorEndpoint + CollectorHeaders in stageUses[c, StartTelemetry]
    some c.given[CollectorEndpoint]
    c.state[CollectorHeaders] = SettingValid iff some c.given[CollectorHeaders]
  }
} for 2

-- SPEC-TELEMETRY-004
run startTelemetryGivenHeaders {
  some c: config/SystemConfiguration | valid[c] and c.state[CollectorHeaders] = SettingValid
} for 2
```

## Named examples

These examples combine more than one feature's settings, so they sit here, where every feature's settings meet. Each
feature's own examples are in its contribution, and the rules they illustrate in the shared
[system configuration](model/system_configuration.md).

SPEC-CONFIG-004: each example sets a valid configuration directory, session store address and collector endpoint, and
changes only what its row names.

| Resolution mode | Other settings                                             | Sign-in transaction lifetime | Valid? | Why                                                |
| --------------- | ---------------------------------------------------------- | ---------------------------- | ------ | -------------------------------------------------- |
| Host            | Base hostname `example.test`                               | none                         | Yes    | No stage requires the sign-in transaction lifetime |
| Host            | Base hostname `example.test`                               | `soon`                       | No     | Sign-in uses its lifetime in every resolution mode |
| Static          | Static alias `springfield`                                 | 0 seconds                    | No     | Sign-in uses its lifetime in every resolution mode |
| Host            | Base hostname `example..test`                              | 2 minutes                    | No     | A valid lifetime never makes up for an invalid one |
| Host            | Base hostname empty                                        | none                         | No     | Present but empty is invalid                       |
| Host            | Base hostname `example.test`, cache lifetime empty         | none                         | No     | An empty cache lifetime is not the default         |
| Host            | Base hostname `example.test`, static alias empty           | none                         | Yes    | An unused setting is ignored, even empty           |
| Host            | Base hostname `example.test`, session store password empty | none                         | No     | A password that is set must not be empty           |
| Static          | Static alias `springfield`, collector endpoint unset       | none                         | No     | Telemetry needs its collector in every mode        |
| Static          | Static alias `springfield`, collector headers empty        | none                         | No     | Headers that are set must not be empty             |

SPEC-CONFIG-006: each example sets a valid session store address and collector endpoint, and otherwise only what its
row names.

| Resolution mode | Configuration directory | Other settings                                                                                    | Names                                                       | Why                                    |
| --------------- | ----------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------- |
| Host            | named                   | Sign-in transaction lifetime 11 minutes                                                           | Base hostname, sign-in transaction lifetime                 | A missing setting and an invalid one   |
| Host            | named                   | Base hostname `example..test`, cache lifetime 0 seconds, sign-in transaction lifetime `soon`      | Base hostname, cache lifetime, sign-in transaction lifetime | Every invalid setting, not the first   |
| Host            | named                   | Base hostname `example.test`, static alias `Spring field`, sign-in transaction lifetime 0 seconds | Sign-in transaction lifetime                                | An unused setting is never named       |
| `subdomain`     | none                    | Base hostname `example..test`                                                                     | Resolution mode, configuration directory                    | No known mode uses the base hostname   |
| Static          | empty                   | Static alias `springfield`                                                                        | Configuration directory                                     | An empty directory is named as invalid |
| Host            | named                   | Base hostname `example..test`, collector endpoint `collector.example.test:4318`                   | Base hostname, collector endpoint                           | Telemetry's settings are named too     |

SPEC-CONFIG-010: each example shows what is named and the values that never appear beside it. Each example is otherwise
valid.

| Settings                                                             | Names                        | Never carries                    | Why                                         |
| -------------------------------------------------------------------- | ---------------------------- | -------------------------------- | ------------------------------------------- |
| Session store address `user:secret@store.example.test`               | Session store address        | `user:secret@store.example.test` | An invalid value can hold a credential      |
| Session store password empty                                         | Session store password       | Any value                        | A credential setting's value is never shown |
| Session store password `secret`, sign-in transaction lifetime `soon` | Sign-in transaction lifetime | `soon`, `secret`                 | No value at all, invalid or valid           |
| Base hostname `example..test`                                        | Base hostname                | `example..test`                  | Not even a value that holds no credential   |
| Collector endpoint `https://user:secret@collector.example.test`      | Collector endpoint           | `user:secret`, `secret`          | An invalid value can hold a credential      |
| Collector headers set, sign-in transaction lifetime `soon`           | Sign-in transaction lifetime | The headers, `soon`              | No value at all, invalid or valid           |

SPEC-CONFIG-008: each example is otherwise valid.

| Setting                                    | What it names                          | Valid? | Why                                        |
| ------------------------------------------ | -------------------------------------- | ------ | ------------------------------------------ |
| Session store address `store.example.test` | The session store does not answer      | Yes    | Whether a service answers is not a value   |
| Session store password set                 | The session store refuses the password | Yes    | A refused password is the service's answer |
| Session store password set                 | The session store asks for no password | Yes    | An unneeded password is still a value      |
| Configuration directory named              | The directory does not exist           | Yes    | Usability is decided for each request      |
| Collector endpoint valid                   | The collector does not answer          | Yes    | Whether a service answers is not a value   |
| Collector headers set                      | The collector refuses the headers      | Yes    | A refused header is the collector's answer |

## Witnesses

Every handler accepts evidence some path from system configuration produces, so the claims are not true of a pipeline
that serves nothing.

```alloy
-- SPEC-TENANT-007, SPEC-PIPE-001, SPEC-PIPE-002, SPEC-TENANT-010, SPEC-SESSION-001, SPEC-SESSION-002, SPEC-SESSION-021, SPEC-SESSION-040
run everyHandlerReachable { all h: Handler | h.accepts in this/SystemConfiguration.^flow }
```

Two different system configurations that differ only in an unused setting exist, so the checks of SPEC-CONFIG-001, 003
and 006 that assume it are not vacuous.

```alloy
-- SPEC-CONFIG-001, SPEC-CONFIG-003, SPEC-CONFIG-006
run twoConfigurationsDifferOnlyInUnused {
  some disj c, d: config/SystemConfiguration | differOnlyInUnused[c, d] and c.state != d.state and valid[c]
} for 2
```
