# Authentication strategy

`/` resolves the tenant under the configured mode and then reads the session.
A resolved tenant with no usable session redirects to `/auth/login`. A host-mode
invalid host or other tenant failure on `/` remains that tenant 404 or 500. Static
mode stays independent of Host. `hasSession()` is removed. The enclosing layout
performs no eager tenant read.

The public login Route Handler resolves the request tenant through `TenantConfigService`
and prepares the configured provider's authorization request using `openid-client`.
It requests code/openid, PKCE S256, fresh state/nonce and `max_age=0`, then returns a
dynamic HTTP 307. Provider preparation has one five-second cancellable deadline.
Tenant errors retain actual login 404/500 outcomes; expected provider, credential, or
transaction failure redirects to `/login-unavailable`. A document request that is
itself a tenant failure keeps that failure's 404 or 500 and does not redirect to login.
A login request whose Fetch Metadata marks it as a non-navigation (`sec-fetch-mode` other
than `navigate`, or without a mode, `sec-fetch-dest` other than `document`) first resolves
the request tenant: a tenant failure keeps its 404 or 500. For a resolved tenant it receives
401 with `Cache-Control: private, no-store`. Either way it prepares nothing, creates no
transaction, and sets no cookie, so a fetch, prefetch, or subresource cannot overwrite a
login in progress.
Navigations and requests without Fetch Metadata keep the behavior above.

Before redirecting, login stores a versioned recoverable attempt in Redis with atomic
`SET ... NX PX` and gives the browser only a 32-byte opaque, unpadded base64url
`oidc-correlation` cookie. The host-only cookie is `HttpOnly`, `SameSite=Lax`, scoped to
`/auth/callback`, and aligned to the attempt lifetime. State, nonce, the PKCE verifier,
credentials, tokens, and identity claims never enter that cookie.

The callback independently resolves the tenant and exact registered authority, qualifies
the correlation/state tuple, and consumes it once with Redis `GETDEL`. `openid-client`
then performs code exchange and issuer, audience, signature, state, nonce, and ID-token
validation with non-repudiation checks enabled. A successful callback requires nonempty
`sub`; a present `auth_time` must be an integer, or the token is invalid.

A validated identity is not itself authority to establish a session: `AuthenticationService.complete`
also confirms that the authentication event is fresh
([#158](https://github.com/PathableAI-org/Pre-ETS/issues/158), B6 decision of 2026-11-09).
Every login requests `max_age=0`. The ID token's `auth_time`, as the exact millisecond instant
its whole seconds denote, must lie in `[attempt start − 30 s, callback time + 30 s]`, both bounds
inclusive. The attempt start is the consumed transaction's creation time, and the callback time
is when the provider's return reached the application. The 30-second tolerance is one fixed
application-wide value with no per-tenant setting, re-prompt fallback, or substitute evidence.
A missing `auth_time` is denied as missing evidence, and one outside the window as stale
(`AuthenticationNotFresh`). Both have already consumed the transaction, return the safe
"Authentication return" page with a cleared correlation cookie, and issue no
`pathable-session`. A provider that ignores `max_age=0` or omits `auth_time` therefore fails
closed. Once freshness is confirmed, the callback derives the tenant's effective session policy,
establishes a Redis-backed session through `SessionService`, and only then writes the host-only
`pathable-session` cookie alongside the cleared correlation cookie, answering 303 to `/` with
`Cache-Control: private, no-store` so the browser leaves the provider and its next request
presents the new session. Establishment or tenant failure fails closed to the same safe page
with no session cookie. Freshness denials log `Authentication freshness denied` with the tenant
alias and the `missing` or `stale` category only; see
[session-state.md](./session-state.md#authentication-completion-signals). See [session-state.md](./session-state.md) for the session contract.

Unqualified input and qualified lookup misses preserve correlation so the original valid
return can still complete. Actual consumption and ambiguous in-flight consumption clear
it. Denial uses the existing safe "Authentication return" presentation and never re-emits
callback parameters or provider/storage details. Public diagnostics remain independent of
provider availability.

The Next proxy runs the default protection gate (`createProtectionProxy`) on every path
except framework build assets and development tooling; see
[session-state.md](./session-state.md#default-entry-point-protection). `/auth/login`,
`/auth/callback`, and `/login-unavailable` are public `GET`/`HEAD` resources that read no
session state. `/login-unavailable` resolves the request tenant before rendering, so an
invalid tenant keeps its 404 or 500.

## Provider discovery reuse

Login and callback both need the provider's discovered metadata. The authentication
service's provider layer owns one process-local Effect `Cache` of that metadata, keyed by
the validated issuer, client ID and client authentication mode (`public` or
`confidential`). A successful discovery is reused for five minutes; the least recently
used entry is evicted beyond 256 distinct keys. The lifetime is a fixed product choice,
not a deployment setting: it removes the per-request discovery round trip while bounding
how long a provider's own metadata change at an unchanged issuer can go unseen.

Tenant files are still read on every request (see [multi-tenancy](./multi-tenancy.md)).
A changed issuer, client ID or client authentication mode is a different key, so the next
login or callback discovers the new provider immediately; the superseded entry simply
ages out. A failed, redirected, mismatched-issuer, timed-out or interrupted discovery is
never cached, so the next request tries again. Concurrent requests for the same key share
one in-flight discovery, which is cancelled only when every waiting request has stopped
waiting.

Only server metadata is cached. Every request still validates the configured issuer and
redirect URI with the loopback-aware URL rule, then builds its own client with the
resolved credential, the manual-redirect fetch hook and its own cancellation signal.
Discovery confirms that the provider reports the configured issuer before the result is
stored. The five-second deadline covers the whole provider operation, whether discovery
is a cache hit or not, and the authorization destination is validated on every login.
Restart the process to discard cached metadata sooner.

## Callback and local-provider settings

`OIDC_CALLBACK_ORIGINS_JSON` is a non-secret JSON map from resolved tenant alias to
exact public origin, default `{}`. Origins forbid credentials, non-root paths, query
and fragment. Login appends `/auth/callback`; incoming Host, forwarded headers and
query data cannot supply the callback authority. Login and callback select the tenant
from the Host as [multi-tenancy.md](./multi-tenancy.md#tenant-selection) describes, where a
port never changes the tenant, then require the Host's hostname and port to equal that
tenant's origin (an absent port is the scheme default); otherwise login is unavailable
and a callback is denied. A malformed explicit map fails
runtime startup; an absent selected alias makes preparation unavailable while
diagnostics remain usable.

`OIDC_ALLOW_INSECURE_LOOPBACK` defaults to false. Explicit true permits HTTP only for
`localhost`, `.localhost` names, `127.0.0.0/8` and `::1`, checked separately at issuer,
actual discovery, authorization and callback boundaries. External HTTP, lookalikes,
wildcard addresses, direct metadata-document issuer shortcuts and discovery redirects
are rejected. Invalid explicit boolean configuration fails startup. HTTPS is the default.

Redis is a process-readiness dependency. `REDIS_URL` defaults to
`redis://127.0.0.1:6379`; the production client disables the offline queue, sends a
response-aware PING every second, and applies a 5-second socket inactivity timeout. The
runtime awaits Redis acquisition before instrumentation declares the process ready. A
failed initial connection requires a corrected dependency and a fresh process.

`OIDC_TX_TTL_SECONDS` defaults to 600 and accepts only base-10 integers from 1 through
600. `OIDC_TX_KEY_PREFIX` defaults to `preets:oidc-tx:v1`; deployments and concurrent test
runs should set an owned prefix. Keys and values are versioned, bounded recovery artifacts,
not sessions. Do not flush shared Redis to operate or test this flow.

For the tracked Keycloak realm, start Redis and Keycloak and verify realm discovery before
opening the app or running callback BDD. Example frontend settings (other required tenant
settings remain in `.env.example`):

```dotenv
OIDC_CALLBACK_ORIGINS_JSON={"springfield":"http://localhost:3000","shelbyville":"http://shelbyville.localhost:3000"}
OIDC_ALLOW_INSECURE_LOOPBACK=true
OIDC_TX_KEY_PREFIX=local:oidc-tx:v1
OIDC_TX_TTL_SECONDS=600
REDIS_URL=redis://127.0.0.1:6379
```

Host-mode browser checks use the registered `springfield.localhost:3000` and
`shelbyville.localhost:3000` origins. BDD supplies those explicit callback origins
independently of its logical request Hosts and random application ports. CI BDD, nightly on
`main` or manually dispatched on any branch, provisions pinned Redis and Keycloak dependencies with bounded
readiness, scenario-owned transaction prefixes, diagnostics and unconditional owned
provider cleanup. Callback scenarios compose two independent Next processes on the same
registered authority to prove cross-instance recovery.
The feature's verification guide, `specs/007-initiate-tenant-oidc/quickstart.md`, is now only in Git history.

Only the tracked Keycloak provider is executed by repository BDD. Microsoft, broker
chains, and a real confidential-provider round trip are not established here. The freshness
window's missing and stale denials are evidenced at the service boundary with controlled ID
tokens. With the tracked provider,
[`fresh-oidc-recovery.feature`](../tests/bdd/requirements/fresh-oidc-recovery.feature) shows
that a remaining provider single sign-on session never yields an application session
silently: first visits, re-entry after logout, and Log in from the signed-out notice each
make the provider authenticate again and yield a new session.

## Configuration for OIDC consumers

Every tenant file requires `oidc.issuer`, `oidc.clientId`, and `oidc.clientAuth`.
Issuer and client ID must be nonempty strings containing a non-whitespace character.
`clientAuth` is `public` or `confidential`; the optional `connection` string preserves
provider integration data without introducing provider-specific application logic.

A public client has no credential reference. A confidential client must supply a
nonempty, non-secret `oidc.clientSecretRef` lookup key. Credentials, tokens, private
keys, and provider credentials do not belong in tenant files. Unknown fields,
including embedded credential fields, are rejected at root and nested boundaries.
This validation cannot detect a secret pasted into an otherwise permitted text field;
configuration producers remain responsible for those values.

The non-secret reference remains configuration data. The server-only
`OIDC_CLIENT_SECRETS_JSON` map resolves it only when authentication needs the selected
confidential client. An absent map is valid and empty. Malformed explicit JSON prevents
process readiness without echoing its value; an absent selected reference fails only that
request. Tenant loading and diagnostics never resolve or disclose the secret.

## Rollout and rollback

Deploy initiation and callback handling together. An attempt begun on an old instance
cannot complete on a new callback, and a new recoverable attempt cannot complete through
an old callback. During a mixed-version rollout, an in-flight login may be denied but must
never be accepted with guessed or partial state. Rollback needs no migration: bounded,
versioned Redis keys, host-only callback-path correlation cookies, and TTL-bounded
session records all expire naturally. A remaining `pathable-session` cookie grants no
protected access and must not be treated as authenticated state by a prior revision.

## Application logout

`POST /auth/logout` ([#155](https://github.com/PathableAI-org/Pre-ETS/issues/155)) invalidates the
application session and expires `pathable-session`. It sends no end-session request to the
identity provider, so a provider session may remain. The B6 decision requires fresh
authentication for every login without a valid application session, and the callback's
freshness check enforces it (see the freshness rule above), so that provider session cannot
silently restore application access. Provider logout would need a requirements decision.

## Session policy handoff

[TenantConfigService](../packages/frontend-services/src/tenant.ts) provides validated
integration data. The tenant module's pure `effectiveSessionPolicy(config)` export
derives the shared effective timeout/warning values. The file schema and policy
implementation are a private child of the tenant module. File parsing preserves omitted fields;
the policy derivation supplies omitted defaults
without changing the diagnostic document. See the
[policy contract](./multi-tenancy.md#idle-timeout-and-warning-policy) for the accepted
values and examples.

Session establishment ([#218](https://github.com/PathableAI-org/Pre-ETS/issues/218)) at the
callback and policy refresh ([#220](https://github.com/PathableAI-org/Pre-ETS/issues/220)) use
this derivation with the then-current validated tenant configuration. Callback exchange and
confidential credential resolution are described above. See
[session-state.md](./session-state.md) for the session boundary, including expiration
enforcement and the expiration warning.
