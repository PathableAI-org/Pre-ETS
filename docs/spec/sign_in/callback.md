---
title: Sign-in callback outcomes
---

# Sign-in callback: does every callback get exactly one outcome, and establish a session only when it should?

A callback brings the identity provider's answer to a sign-in transaction back to Pre-ETS. This file states the design
as an outcome table and a response table, and checks SPEC-SESSION-021, 025, 028 to 031 and 039, from the
[claim map](README.md#claim-map), against them. The race between callbacks for one sign-in transaction is in
[transactions.md](transactions.md); what an established callback sets is in [rules.md](rules.md).

## What the model holds

A sign-in transaction is bound to the tenant alias it began under. By the time its callback arrives it is live (found,
started in this browser and within its lifetime), missing (never started, or already consumed), started in another
browser, or past its lifetime. A callback carries the tenant alias tenant resolution gave it, the sign-in transaction
it names, and what the identity provider answered: an authentication, a cancellation or an error. An authentication
comes with an ID token whose checks pass or fail, and whose authentication time is missing, stale or fresh as
[rules.md](rules.md) computes it. A callback also notes whether every store and the identity provider it called
answered. Two tenants may hold identical tenant configuration, so a comparison that read configuration instead of
aliases could mistake one tenant for another. The tenant aliases and tenant configuration come from the shared
[tenancy](../request/tenancy.md) model, and the statuses from the shared [response](../request/response.md) model, which
this file opens.

```alloy
module sign_in/callback
open request/tenancy
open request/response

abstract sig TransactionState {}
one sig Live, Missing, OtherBrowser, PastLifetime extends TransactionState {}

sig SignInTransaction { tenant: one TenantAlias, state: one TransactionState }

abstract sig ProviderAnswer {}
one sig Authenticated, Cancelled, ProviderError extends ProviderAnswer {}

abstract sig TokenCheck {}
one sig TokenValid, TokenInvalid extends TokenCheck {}

abstract sig AuthenticationTime {}
one sig TimeMissing, TimeStale, TimeFresh extends AuthenticationTime {}

abstract sig Reachability {}
one sig AllAnswered, SomeoneSilent extends Reachability {}

abstract sig CallbackOutcome {}
one sig Established, Denied, Unavailable extends CallbackOutcome {}

sig Callback {
  resolvedTenant: one TenantAlias,
  transaction: one SignInTransaction,
  answer: one ProviderAnswer,
  token: one TokenCheck,
  authenticationTime: one AuthenticationTime,
  reachability: one Reachability,
  outcome: set CallbackOutcome
}

pred freshAuthenticationConfirmed[c: Callback] {
  c.answer = Authenticated and c.token = TokenValid and c.authenticationTime = TimeFresh
}
```

## The outcome table

This is the design. Each row has a condition and the outcome it gives.

- A callback that a store or the identity provider did not answer is unavailable, whatever else it carries: the
  sign-in's state is unknown, so it is neither established nor told it was denied (row 0).
- A sign-in transaction that is not live, or that began under another tenant, is denied before the identity
  provider's answer is read, since that answer belongs to no attempt this browser can complete here (row 1). Tenants
  are compared by alias, never by tenant configuration. A callback from another browser or tenant is denied before it
  consumes the transaction, so the browser that started it can still complete it ([transactions.md](transactions.md)).
- A cancellation, an error, a failed token check, or an authentication time that is missing or stale is denied: no
  fresh authentication was confirmed (row 2). Missing and stale are the same outcome; only the operators' diagnostics
  tell them apart.

| Row | Condition                                                                                | Outcome     |
| --- | ---------------------------------------------------------------------------------------- | ----------- |
| 0   | A store or the identity provider did not answer                                          | Unavailable |
| 1   | The sign-in transaction is not live, or its tenant is not the callback's resolved tenant | Denied      |
| 2   | Fresh authentication is not confirmed                                                    | Denied      |
| 3   | Fresh authentication is confirmed for a live sign-in transaction of the resolved tenant  | Established |

```alloy
pred liveOwnTenant[c: Callback] {
  c.transaction.state = Live and c.transaction.tenant = c.resolvedTenant
}

pred row0[c: Callback] { c.reachability = SomeoneSilent }
pred row1[c: Callback] { c.reachability = AllAnswered and not liveOwnTenant[c] }
pred row2[c: Callback] {
  c.reachability = AllAnswered and liveOwnTenant[c] and not freshAuthenticationConfirmed[c]
}
pred row3[c: Callback] {
  c.reachability = AllAnswered and liveOwnTenant[c] and freshAuthenticationConfirmed[c]
}

fun tableOutcome[c: Callback]: set CallbackOutcome {
    (row0[c] => Unavailable else none)
  + (row1[c] => Denied else none)
  + (row2[c] => Denied else none)
  + (row3[c] => Established else none)
}

fact outcomeTable { all c: Callback | c.outcome = tableOutcome[c] }
```

## The response table

An established callback sends the browser to its sign-in transaction's return page and establishes a session. A
denied callback gets HTTP 401 with an explanation and a Login action, which starts a new sign-in transaction. An
unavailable callback gets HTTP 500, as a request whose session the session store cannot answer for does in
[session_admission](../session_admission/responses.md), with a Login action, since the user's way on is to sign in
again. Only an established callback writes a session. An unavailable callback whose session write the store applied
but did not answer has changed sessions all the same; that is the accepted limit in the [README](README.md#limits), and
the table holds what the callback sets out to do.

| Outcome     | Response         | Status   | Login action | Session change |
| ----------- | ---------------- | -------- | ------------ | -------------- |
| Established | Return page      | Redirect | No           | Establishes    |
| Denied      | Denial page      | 401      | Yes          | None           |
| Unavailable | Unavailable page | 500      | Yes          | None           |

```alloy
abstract sig SessionChange {}
one sig Establishes, NoChange extends SessionChange {}

abstract sig LoginAction {}
one sig WithLogin, WithoutLogin extends LoginAction {}

abstract sig CallbackResponse { status: one Status, login: one LoginAction, change: one SessionChange }
one sig ReturnPage extends CallbackResponse {} { status = Redirect and login = WithoutLogin and change = Establishes }
one sig DenialPage extends CallbackResponse {} { status = Http401 and login = WithLogin and change = NoChange }
one sig UnavailablePage extends CallbackResponse {} { status = Http500 and login = WithLogin and change = NoChange }

one sig CallbackAnswer { response: CallbackOutcome -> CallbackResponse }

fact responseTable {
  CallbackAnswer.response =
      Established -> ReturnPage
    + Denied      -> DenialPage
    + Unavailable -> UnavailablePage
}
```

## Checks

Each check quantifies over every callback within scope, or every outcome. None of them names a row.

SPEC-SESSION-029: `one c.outcome` holds only if exactly one row matches each callback, and every outcome has exactly
one response. The checks of SPEC-SESSION-021, 025, 028 and 039 rely on the first, since `not in` passes over a callback
with no outcome, and those of 030 and 031 on the second.

```alloy
-- SPEC-SESSION-029
assert exactlyOneOutcome {
  all c: Callback | one c.outcome
  all o: CallbackOutcome | one CallbackAnswer.response[o]
}
-- SPEC-SESSION-029
check exactlyOneOutcome for 2
```

SPEC-SESSION-021, in part: an established callback always had a live sign-in transaction to consume, an authentication
from the identity provider, an ID token that passed its checks and a fresh authentication time. The check names each of
these rather than the predicate the table uses, so a table that let a cancellation, a failed token or a stale time
through would fail it. [pipeline.md](../request/pipeline.md) checks that no stage establishes a session without a consumed
transaction and fresh authentication.

```alloy
-- SPEC-SESSION-021
assert establishedNeedsTransactionAndFreshness {
  all c: Callback | Established in c.outcome implies {
    c.transaction.state = Live
    c.answer = Authenticated
    c.token = TokenValid
    c.authenticationTime = TimeFresh
  }
}
-- SPEC-SESSION-021
check establishedNeedsTransactionAndFreshness for 2
```

SPEC-SESSION-025: tenants are told apart by alias, so a callback that reaches another tenant than its sign-in
transaction's is never established, even when both tenants hold the same tenant configuration.

```alloy
-- SPEC-SESSION-025
assert otherTenantNeverEstablished {
  all c: Callback | c.transaction.tenant != c.resolvedTenant implies Established not in c.outcome
}
-- SPEC-SESSION-025
check otherTenantNeverEstablished for 2
```

SPEC-SESSION-028: a sign-in transaction started in another browser never leads to an established callback, whatever
the identity provider answered. That such a callback leaves the transaction unconsumed is SPEC-SESSION-040, in
[transactions.md](transactions.md), with the race in which a transaction's lifetime passes (SPEC-SESSION-038).

```alloy
-- SPEC-SESSION-028
assert otherBrowserNeverEstablished {
  all c: Callback | c.transaction.state = OtherBrowser implies Established not in c.outcome
}
-- SPEC-SESSION-028
check otherBrowserNeverEstablished for 2
```

SPEC-SESSION-039: an ID token that fails any of its checks never leads to an established callback, however fresh its
authentication time. Which checks it must pass is listed in [rules.md](rules.md#confirming-fresh-authentication).

```alloy
-- SPEC-SESSION-039
assert failedTokenNeverEstablished {
  all c: Callback | c.token = TokenInvalid implies Established not in c.outcome
}
-- SPEC-SESSION-039
check failedTokenNeverEstablished for 2
```

SPEC-SESSION-030: the denied response has status 401, offers a Login action and changes no session. That no denied
callback writes a session also follows from SPEC-SESSION-021's check in [pipeline.md](../request/pipeline.md): a session is
established only after fresh authentication, which a denied callback never has.

```alloy
-- SPEC-SESSION-030
assert deniedGets401AndLogin {
  CallbackAnswer.response[Denied].status = Http401
  CallbackAnswer.response[Denied].login = WithLogin
  CallbackAnswer.response[Denied].change = NoChange
}
-- SPEC-SESSION-030
check deniedGets401AndLogin for 2
```

SPEC-SESSION-031: every callback that a store or the identity provider did not answer is unavailable, whatever else
it carries, so silence is never reported to the user as a denial; and the unavailable response has status 500, offers
a Login action and sets out to change no session.

```alloy
-- SPEC-SESSION-031
assert unavailableGets500 {
  CallbackAnswer.response[Unavailable].status = Http500
  CallbackAnswer.response[Unavailable].login = WithLogin
  CallbackAnswer.response[Unavailable].change = NoChange
}
-- SPEC-SESSION-031
check unavailableGets500 for 2

-- SPEC-SESSION-031
assert silenceIsUnavailable {
  all c: Callback | c.reachability = SomeoneSilent implies Unavailable in c.outcome
}
-- SPEC-SESSION-031
check silenceIsUnavailable for 2
```

## Scope

Scope 2 is the smallest that tells apart every case the claims name: two tenant files, named for two aliases,
holding one identical configuration, so a comparison of configuration shows; two sign-in transactions, one of each tenant; and two
callbacks, so a callback of one tenant can name the other tenant's sign-in transaction. Every value of the one-valued
signatures is in scope at once. Every check is exhaustive within it, and the witnesses run at the same scope.

## Witnesses

Each outcome is reachable, and so are the denials a reader would question, so the checks are not true of a table that
never establishes or never denies.

```alloy
-- SPEC-SESSION-021, SPEC-SESSION-029
run established { some c: Callback | Established in c.outcome } for 2

-- SPEC-SESSION-025
run otherTenantWithSameConfigurationDenied {
  some c: Callback | c.transaction.tenant != c.resolvedTenant
    and some configurationOf[c.resolvedTenant]
    and configurationOf[c.transaction.tenant] = configurationOf[c.resolvedTenant]
    and freshAuthenticationConfirmed[c] and c.transaction.state = Live and Denied in c.outcome
} for 2

-- SPEC-SESSION-021, SPEC-SESSION-030
run staleAuthenticationTimeDenied {
  some c: Callback | liveOwnTenant[c] and c.answer = Authenticated and c.token = TokenValid
    and c.authenticationTime = TimeStale and Denied in c.outcome
} for 2

-- SPEC-SESSION-028
run otherBrowserDenied {
  some c: Callback | c.transaction.state = OtherBrowser and freshAuthenticationConfirmed[c] and Denied in c.outcome
} for 2

-- SPEC-SESSION-031
run unavailable { some c: Callback | Unavailable in c.outcome } for 2

-- SPEC-SESSION-021, SPEC-SESSION-030
run cancelledDenied {
  some c: Callback | liveOwnTenant[c] and c.answer = Cancelled and Denied in c.outcome
} for 2

-- SPEC-SESSION-039
run failedTokenWithFreshTimeDenied {
  some c: Callback | liveOwnTenant[c] and c.answer = Authenticated and c.token = TokenInvalid
    and c.authenticationTime = TimeFresh and Denied in c.outcome
} for 2
```
