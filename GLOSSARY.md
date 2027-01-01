# Pre-ETS

Pre-ETS: a multi-tenant application in which job coaches document the services they deliver to participants. This
glossary defines what the project's domain terms mean; requirements own behavior, and the formal specs and workspace guidance own design.

## Tenants

**Tenant**:
One group Pre-ETS operates on behalf of and is paid by. Every user and every record belongs to exactly one tenant. One
deployment serves every tenant, yet from outside each tenant looks like its own instance.
_Avoid_: Organization, customer, client, instance

**Deployment**:
One running Pre-ETS, made of one or more containers that share one system configuration, one configuration directory
and one configuration cache, serving every tenant.

**Container**:
One running copy of the Pre-ETS application in a deployment. A deployment may run several at once, and any of them may
serve a request for any tenant.
_Avoid_: Node, server, instance, pod

**Environment**:
Where a deployment runs, as its system configuration says: a local development environment or a deployed environment.
Nothing else about the deployment decides which.
_Avoid_: Runtime mode, stage

**Local development environment**:
An environment that a deployment's system configuration says is one for local development. It is the only kind of
environment that can have a local development connection.
_Avoid_: Local environment, development mode

**Deployed environment**:
An environment that a deployment's system configuration says is a deployed one.
_Avoid_: Production, when any deployed environment is meant

**Development credential**:
A credential that a local development environment uses to reach a service or to sign in, such as the password of a
synthetic user. It may be published with the code. PREETS-SECURITY-004 says what it must not let its
holder do.
_Avoid_: Test secret, local secret

**Synthetic user**:
A made-up user, for developing or testing Pre-ETS, who stands for no real person.
_Avoid_: Demo user, test account

**Operator**:
A person on our team who maintains a deployment's system configuration and tenant files.

**Operations expectation**:
A requirement with the Operations classification. It says what the people who run and change Pre-ETS rely on:
operators, on-call, and developers who deploy it or set it up. It names the requirements it serves; what users, API
clients and auditors rely on belongs to a requirement with another classification.
_Avoid_: Observability requirement, operational requirement

**Tenant alias**:
The short lowercase name that identifies one tenant, always a hostname label. In host mode
it is the label a request's host carries in front of the base hostname; in static mode it is the one alias the
deployment is set to.
_Avoid_: Tenant id, tenant slug, subdomain

**Hostname label**:
One dot-separated part of a hostname, as DNS defines it: 1 to 63 letters, digits and hyphens, starting and ending with
a letter or a digit. Every tenant alias is one, in lowercase.

**Hostname**:
One or more hostname labels joined by single dots, with no final dot, port, path or credentials. A base hostname is
one, and a single label such as `localhost` is enough.

**Tenant resolution**:
The work that gives one request exactly one tenant, from the request host or the static alias as the resolution mode
says, by selecting its tenant alias and taking that alias's tenant configuration from the configuration cache, or from
its tenant file when no cached configuration remains, before any tenant-dependent behavior runs.
When it can't, it fails with tenant not found or a configuration failure. Each request carries its own resolution
outcome; there is no process-wide current tenant. Requirement area `TENANT`.
_Avoid_: Tenant lookup, current tenant, tenant switching

**Resolution mode**:
The deployment-wide choice of how tenant resolution selects a tenant: host mode, which takes the alias from the
request's host, or static mode, which always selects one configured alias whatever the host.
_Avoid_: Tenant mode, routing mode

**Request host**:
The host a request names. In host mode it selects the tenant alias it carries in front of the base hostname, or no
alias; static mode ignores it. The application reads it from the request's Host header alone, never from a forwarded
header or a query parameter.
_Avoid_: Subdomain

**System configuration**:
The process-level settings a deployment starts with and keeps for its lifetime, such as the resolution mode; invalid
system configuration prevents startup. It is not the tenant configuration, which is one tenant's settings, read through the configuration cache and
changeable by an operator while the process runs.
_Avoid_: Environment configuration, process configuration

**Setting**:
One named value of the system configuration, such as the resolution mode or the session store address. Each setting has
one setting owner.

**Environment variable**:
A named value that a container is given when it starts. Each setting reaches a container as one; one that no setting
owner declares is ignored.
_Avoid_: Environment, when a variable is meant

**Setting owner**:
The one part of the system that declares a setting and its rules: logging, telemetry, tenant resolution, sign-in or the
session store.

**Phase**:
One kind of run of a deployment, with its own subject, assumptions and result: startup, one run for each container's
start, and request, one run for each request. The startup phase hands a result to the request phase only through the
phase boundary. The spec files that follow this split are in [the spec rules](.agents/planning.md#specs).

**Request environment**:
What every request assumes of a started deployment: the resolution mode and the setting its rule applies, the
configuration directory, the cache lifetime, the sign-in transaction lifetime and the session store. It may also hold a
collector, which no request needs. It is well-formed when a request has what it needs. It is not the
environment a deployment runs in.
_Avoid_: Environment

**Startup result**:
What a container's completed start gives: the valid system configuration it started with and the values it gives each
setting a stage uses. A start that does not complete gives none.

**External service**:
A service outside Pre-ETS that a setting of the system configuration says how to reach: the session store or the
collector. An identity provider is not one, because a tenant configuration names it.

**Health check**:
One pass that asks each external service it is given for an answer, with the service's own harmless request, and reports
every failure the services' checks end with, each with its service and the error met. A service with no failure
accepted. Whoever runs it says which services it is given and what
the report means. A container's start runs two, the collector's first.
_Avoid_: Status endpoint, which is a route

**Status endpoint**:
The public route a running container answers without a session. PREETS-SESSION-001 and PREETS-TENANT-003 call it a health
check.
_Avoid_: Health check, readiness check

**Startup health check**:
A check each container makes at each of its own starts, after its system configuration is valid, that an external
service the deployment is configured to use answers, the collector included when telemetry is on. A container that
fails one takes no traffic from that start. PREETS-OPS-006 sets what counts as an answer.
_Avoid_: Health check, when one service's check at a start could be meant; readiness check

**Harmless request**:
A request that a health check makes of an external service, and that leaves nothing changed that a user or
another container relies on.

**Health check time limit**:
How long a health check may take over one external service in total, every retry included. Whoever runs the health check
sets it; the startup spec sets the value for a startup health check.
_Avoid_: Timeout, when one attempt's could be meant

**Tenant file check**:
The check each container makes at each of its own starts that every tenant file in the configuration directory can be
read and is valid tenant configuration for the release being started and, in static mode, that the static alias has a
tenant file. A container that fails it takes no traffic from
that start. It never contacts the services a tenant file names.
_Avoid_: Tenant scan, startup health check

**Tenant file check time limit**:
How long one tenant file check may take in total. The startup spec sets its value.

**Failed start**:
A container's start that does not complete: its system configuration is invalid, or a startup health check, the tenant
file check or another part of the start fails. The container takes no traffic from it.
_Avoid_: Crash, boot failure

**Failed start send limit**:
How long a failed start waits for the collector to accept the telemetry it still holds before the container exits. The
startup spec sets its value. It is not the telemetry delivery limit, which is an orderly stop's.
_Avoid_: Flush timeout

**Readable form**:
A form of an IP address in which a reader can see the address, such as `10.0.1.23` or `ip-10-0-1-23`. A digest of the
address, or an encoding that hides it, is not one.
_Avoid_: Plain address, raw address

**Process output**:
What a container's own process writes, which an operator can read before telemetry has started and without it. It is
application log output, so PREETS-SECURITY-003 says what it never carries.
_Avoid_: Console, stdout

**Log level**:
The setting of the system configuration that says the least severe log record the process output writes.
_Avoid_: Verbosity

**Log record**:
One entry a container writes about what it did, such as a failed start's line naming a setting.
_Avoid_: Log line, log message

**Runtime mode**:
The setting of the system configuration that says whether a container runs for development, production or test, and so
whether the process output is written in the pretty format, for a person, or the JSON format, one log record a line,
for a machine. It also says which environment the deployment is in.
_Avoid_: Environment, node environment

**Phase boundary**:
Where the startup phase hands over to the request phase: it says when a startup result builds a well-formed request
environment and holds the claims that span both phases. The spec file that holds it is in
[the spec rules](.agents/planning.md#specs).
_Avoid_: Boundary, when the phase boundary could be meant

**Secret**:
A value that lets whoever holds it act as a person, a session or the system, or open what it protects, such as a
password, a private key, an API key or a token. It is one even when it is published, as a development credential may be.
A user name is not a secret. Say service credential for a secret a deployment presents to a service, and credential
setting for a setting that holds one.
_Avoid_: Sensitive value

**Credential setting**:
A setting of the system configuration whose value lets whoever holds it reach a service as the deployment, such as
the session store password.
_Avoid_: Secret setting

**Service credential**:
A credential a deployment presents to a service it calls so that the service accepts it, wherever the deployment gets
it from. The value of a credential setting is one; so is an identity provider client secret, which a tenant file names
only by a lookup key; and so is a value issued for one person's sign-in, such as an authorization code or an access
token.
_Avoid_: Service secret, API key

**Protected path**:
The part of a connection from a container to a service that must be protected. It starts at the machine the container
runs on and ends at the machine the service runs on, with one exception: when another organization runs the service and
the hosting platform does not carry the path to it, it ends where that organization accepts the connection.

**Protected in transit**:
Said of a connection from a deployment to a service when all of the following hold for its whole protected path:
nobody who can observe or alter the connection can learn a service credential sent over it; and, before one is sent,
the service is verified to be the one the deployment was configured to reach, by the deployment or by the platform
encryption that protects the connection. PREETS-SECURITY-004 says which connections need it.
_Avoid_: Encrypted, secure connection

**Learned address**:
The name or address that a service gives a deployment as the place to send a service credential, whether its own or
another service's, such as the one an identity provider's published description of itself gives. The network address that looking up a service's
name returns is not one. PREETS-SECURITY-004 says when a deployment may send a service credential to one.

**Same-machine connection**:
A connection from a container to a service whose traffic never leaves the machine the container runs on. A service that
is itself packaged to run in isolation has one when it runs on the same host as the container and their traffic stays
on that host; on two hosts of one cluster they do not. A developer's own computer is one machine, together with any
virtual machine on it that runs its local services. Any other virtual machine is a machine of its own.
_Avoid_: Local connection, internal connection

**Asks for a protected connection**:
Said of an address that says the connection must be encrypted, as one that starts with `https://` or `rediss://` does.
Any other address asks for an unprotected connection. Each address decides only for the connection made to it.
_Avoid_: Secure address

**Local development connection**:
A connection to a service from a deployment in a local development environment, when the address it uses, whether
configured or learned, asks for an unprotected connection. The service may run on any machine. An
address used because a protected connection failed never makes one. PREETS-SECURITY-004 and PREETS-SECURITY-005 allow it.
_Avoid_: Insecure connection, local connection

**Loopback host**:
A host that always means the machine the container runs on: `localhost`, an IPv4 address from `127.0.0.0` to
`127.255.255.255`, or the IPv6 address `::1`.

**Base hostname**:
The host suffix, in host mode, that every tenant's host ends with after its tenant alias label. It is part of the
system configuration.

**Static alias**:
The one tenant alias a static-mode deployment always selects. It is part of the system configuration.

**Configuration directory**:
The one directory, named by the system configuration, that holds every tenant file of a deployment. It is usable when
it exists, is a directory and can be read.

**Tenant file**:
The one file in the configuration directory, named for a tenant alias, that holds that tenant's tenant configuration. A
deployment knows a tenant only by its tenant file; there is no separate list of tenants. A tenant file is malformed when
its content is not valid tenant configuration, and valid when it can be read and is not malformed.
_Avoid_: Tenant record, config file

**Tenant configuration**:
One tenant's settings as read from its tenant file, such as its display name, identity provider and session policy. An
operator can change it while the process runs. It is not the system configuration.

**Configuration cache**:
The store, shared by every container of a deployment, that keeps tenant configuration by tenant alias once a container
has read it from a valid tenant file. Each **cached configuration** lasts one cache lifetime from when its tenant file
was read, counted from when the read began, however late it was cached; using it doesn't extend that. Each deployment has its own; two deployments never share
one.
_Avoid_: Tenant cache, config cache

**Cache lifetime**:
How long a cached configuration lasts. It is part of the system configuration, and the default cache lifetime unless
set.

**Default cache lifetime**:
The cache lifetime of a system configuration that sets none. PREETS-TENANT-004 sets its value.

**Resolution outcome**:
How tenant resolution ends for one request: **resolved**, carrying its one tenant's tenant configuration; **tenant not
found**, when the request names no tenant, which looks like any missing page; or **configuration failure**, when a
tenant is named but its configuration can't be used, which is a defect for the operators to fix.

**Uncached request**:
A request that finds no cached configuration for its selected tenant alias. PREETS-TENANT-004 sets which outcomes
apply to it.

**Unknown alias**:
A tenant alias that has no tenant file in a usable configuration directory and no cached configuration.
PREETS-TENANT-005 sets what a request for it receives.

**Tenant-dependent behavior**:
Anything a request does that needs its tenant, such as authenticated pages, sign-in and any
data lookup, since the tenant decides which tenant's data is read. Behavior that needs no tenant, usually assets,
the status endpoint and framework requests designated public, is **tenant-independent**.

## Sessions

**Release**:
One built version of Pre-ETS; every container of a deployment runs the same release.

**Adjacent release**:
Two releases are adjacent in an environment when the newer one was deployed there to replace the older one.

**Rollback**:
A deployment that replaces a release with the release it had itself replaced.

**Unrecognized state**:
A session or sign-in transaction record that the session store returned in a form that the release reading it does not
accept, including one it cannot parse.

**User**:
A person who signs in to Pre-ETS through their tenant's identity provider. Every user belongs to exactly one tenant.
_Avoid_: Account

**Sign-in**:
The flow through which a user authenticates with their tenant's identity provider and gets a session.
_Avoid_: Login flow, authentication flow

**Identity provider**:
The OIDC service a tenant configuration names, where that tenant's users authenticate. Pre-ETS never collects their
credentials.
_Avoid_: IdP, auth server

**Sign-in transaction**:
One attempt to sign in, from the moment Pre-ETS sends the browser to the identity provider until a callback consumes it
or its lifetime passes. It holds the tenant it began under, its start on the shared clock, the page to return to and
the one-time values that tie the identity provider's answer to it. Only the browser that started it can complete it.
_Avoid_: Login transaction, authentication attempt

**Sign-in transaction lifetime**:
How long a sign-in transaction lasts from its start. It is part of the system configuration, the same for every
tenant, and the default sign-in transaction lifetime unless set.
_Avoid_: Transaction TTL

**Default sign-in transaction lifetime**:
The sign-in transaction lifetime of a system configuration that sets none. Sign-in's settings in the spec set
its value.

**Callback**:
The request through which the identity provider's answer to a sign-in transaction returns to Pre-ETS. It ends
**established**, **denied** or **unavailable**.
_Avoid_: Redirect, return

**Refused sign-in**:
A sign-in that stops because the deployment, to meet PREETS-SECURITY-004, refuses to use a connection the sign-in
needs, or to send a service credential over one, before the browser is sent to the identity provider or at the callback.
The connection is one to the tenant's identity provider or to a learned address that provider gave. A callback at which
the sign-in is refused ends unavailable. An identity provider that does not answer does not make a refused sign-in.
PREETS-SESSION-015 sets what the person gets.
_Avoid_: Denied sign-in, blocked sign-in

**ID token**:
The identity provider's signed statement, in answer to one sign-in transaction, of which user authenticated and when.

**Authentication time**:
The moment, named in an ID token, at which the user last authenticated with the identity provider.

**Fresh authentication**:
Authentication the identity provider performed for this sign-in transaction itself, rather than a single sign-on
session it reused. It is confirmed only from the ID token's authentication time.
_Avoid_: Reauthentication

**Unsupported tenant**:
A tenant whose identity provider, or a broker in front of it, does not supply the evidence that confirms fresh
authentication. PREETS-SESSION-013 sets what sign-in does for it.

**Freshness tolerance**:
The allowance for clock difference applied to both bounds of the authentication time when fresh authentication is
confirmed. PREETS-SESSION-013 sets its value.

**Session identifier**:
The value a browser presents to name its session. A new one is drawn for every session, so no two sessions ever
share one.
_Avoid_: Session ID, session cookie

**Login action**:
The control on a page that explains a failed or ended sign-in, such as recovery content or the callback's denial
page, which starts a new sign-in.

**Origin**:
The scheme, host and port a tenant's pages are served from. A path on the tenant's own origin never leads the browser
to another site.

**Signed-out page**:
A public page a logout can end on. PREETS-SESSION-014 sets when a logout ends on it and what it tells the person.

**Signed-out notice**:
A notice that says a session ended and offers a Login action, shown in place of a tab's protected content once its
page's session is no longer valid, or on the signed-out page while the browser is still signed in. PREETS-SESSION-014
sets when a tab shows it and what it says.

**Session**:
The application session one user holds after sign-in, bound to that user and to the tenant they signed in through. A
session is valid while the session store holds a record of it that is not unrecognized state and whose deadline is
still ahead on the shared clock; an ended or missing session, or one whose record is unrecognized state, is not one
admission accepts.
_Avoid_: Login, auth session, visit

**Page's session**:
The session an open protected page was served under. A new sign-in gives the browser a new session and leaves an
already-open page's session as it was.

**Session store**:
The store, shared by every container of a deployment, and by the deployments of adjacent releases in the same
environment, whether they run side by side or one after the other, that holds each session's record (its user, tenant,
deadline and warning lead) and each sign-in transaction. A container keeps no session of its own between requests.
_Avoid_: Session cache

**Session store address**:
The setting of the system configuration that says where the session store is. It is the same for every tenant.
_Avoid_: Redis URL, store URL

**Session store password**:
The credential setting the session store asks for, when it asks for one. It is part of the system configuration and
the same for every tenant.
_Avoid_: Redis password

**Shared clock**:
The session store's clock. Every deadline, and whether a moment is before one, is judged on it, never on a container's
or a browser's clock.

**Idle timeout**:
How long a session stays valid without a renewal, set in the tenant configuration in whole minutes.
_Avoid_: Session timeout, TTL

**Minimum idle timeout**:
The smallest idle timeout a tenant configuration may set. PREETS-SESSION-008 sets its value.

**Maximum idle timeout**:
The largest idle timeout a tenant configuration may set. PREETS-SESSION-008 sets its value.

**Default idle timeout**:
The idle timeout of a tenant configuration that sets none. PREETS-SESSION-008 sets its value.

**Warning lead**:
How many minutes before a session's deadline the expiration warning opens, set in the tenant configuration; 0 means no
warning.

**Default warning lead**:
The warning lead used when a tenant configuration sets none. PREETS-SESSION-011 sets its value and when it applies.

**Deadline**:
The moment on the shared clock at which a session expires unless a renewal moves it. Some requirements also call it
the **idle deadline**.
_Avoid_: Expiry time, expiration

**Renewal**:
What admission does to an admitted request's session, unless the request is designated **non-renewing**, on an
explicit list as public resources are: it moves the session's deadline and adopts the idle timeout and warning lead of
the request's tenant configuration.
_Avoid_: Refresh, touch, keep-alive

**Qualifying activity**:
The user activity that renews a still-valid session once communicated to the server. PREETS-SESSION-009 sets what
counts.

**Activity communication window**:
The period, measured from a session's most recent in-page activity communication from any of its tabs, within which
further in-page interaction is coalesced into one communication. PREETS-SESSION-009 sets its value.

**Synchronization bound**:
The longest a running tab sharing a session may take to reflect a renewal, logout, expiration or warning change made
elsewhere, or a resumed tab to conceal protected content. PREETS-SESSION-010 sets its value.

**Fresh entry**:
An entry to a protected page through a new tab, an existing-tab refresh or browser back/forward navigation.
PREETS-SESSION-004 sets what it does without a valid session.

**Resume**:
A browser tab becoming visible, being unfrozen or being restored from the back/forward cache.

**Logout**:
A user's request to end their session at once, wherever it is in use.
_Avoid_: Sign-out

**Unresolved logout**:
A logout, made with page scripts, that a tab whose page's session is that session has sent, and whose answer has not
yet reached any such tab.
It stops being unresolved once a tab whose page's session is that session gets an answer to a confirmation with the
server, started after the logout was sent and answered after the logout's cutoff, that shows the session still valid.
A renewal counts as such a confirmation.

**Logout cutoff**:
The time, one logout window after a tab sends a logout, from which that logout no longer ends the session it carries
if it reaches the session store. Both times are judged on the shared clock. A logout made without page scripts has
none. PREETS-SESSION-014 sets what such a logout does.

**Logout window**:
How long after a logout is sent its logout cutoff falls. PREETS-SESSION-014 sets its value.

**Logout-incomplete notice**:
A notice that says a logout did not take effect and offers to log out again, shown by the tab the logout was sent
from. PREETS-SESSION-014 sets when a tab shows it and what it says.

**Ended session**:
A session that has expired, because the shared clock reached its deadline, or that has been logged out, or that a
callback ended when it established a new session for the same browser.

**Expired state**:
The view of an ended session that PREETS-SESSION-012 sets, with the blocking expiration modal. PREETS-SESSION-014 sets
when a tab shows it.

**Known expiry**:
An expiry the system counts as the cause of a session's end. Engineering chooses which expiries count; a session
that ended before its deadline, or whose record was removed before it, never has a known expiry. PREETS-SESSION-007
sets what recovery says for one.
_Avoid_: Known expiration

**Known denial**:
A protected submission the page knows the server denied because the submission had no valid session. A submission
whose own denial response reached the page is a known denial, also when that response is the recovery page that
answers a submission made without page scripts. PREETS-SESSION-007 sets what recovery says for one.

**Request on behalf of a session**:
A request that presents the session's session identifier, or a credential or token issued to the session or to the
sign-in transaction that established it, wherever the request is sent.

**Resource**:
Anything a request can ask Pre-ETS for: a page, an action or another endpoint. Every resource is **protected** unless
it is designated **public**: a public resource is on an explicit list and answers without a session, such as the
sign-in callback.
_Avoid_: Route, open route, unauthenticated route

**Action**:
An operation an open page submits to the server to run, such as saving a form. The requirements call it a Server
Action, after the framework feature that implements it.

**Document entry**:
A request to a protected resource that is the browser navigating to a page, as when a person opens it in a new tab,
types its address, refreshes it, goes back or forward, or follows a link that loads a whole page. The session
admission spec sets which requests count. Every fresh entry that reaches the server is a document entry.
_Avoid_: Page request, navigation request, page load

**Application request**:
A request to a protected resource that is not a document entry: an action, or a request a page makes on its own, such
as a prefetch, a data fetch for in-page navigation, a subresource or a session coordination call. Only a document
entry is answered with sign-in at admission.
_Avoid_: Background request, API request, fetch

**Admission**:
The step that decides, for a request to a protected resource that tenant resolution has resolved, whether its session
lets it in. It compares the session's tenant with the request's tenant by tenant alias, never by tenant configuration.
_Avoid_: Authorization, auth check, protection gate

**Admission outcome**:
How admission ends for one request: **admitted**, when the request runs as the session's user in the request's tenant;
**forbidden**, when its valid session belongs to another tenant; **unauthenticated**, when it has no valid session; or
**session unavailable**, when the session store cannot answer for its session.

## Telemetry

**Telemetry**:
The traces, metrics and logs Pre-ETS exports so operators can observe it, from the server and from the browser.
Application log output, such as the console, is not telemetry.
_Avoid_: Observability data, monitoring

**Collector**:
The service outside Pre-ETS that receives its telemetry.
_Avoid_: Telemetry backend

**Available for an orderly stop**:
What the collector is for a stop during which it accepts all the telemetry the process sends it, for as long and as soon
as PREETS-OPS-012 sets. One that only takes a connection is not.
_Avoid_: Reachable, which leaves open whether telemetry is accepted

**Telemetry switch**:
The setting of the system configuration that turns telemetry on or off. Telemetry is on unless it is set to off.
_Avoid_: Telemetry toggle, telemetry flag

**Collector endpoint**:
The setting of the system configuration that says where a container sends its telemetry. It is ignored with telemetry
off.
_Avoid_: OTLP endpoint, exporter URL

**Collector headers**:
The credential setting that holds the name and value pairs a container sends the collector with its telemetry, when the
collector asks for them. It is ignored with telemetry off.
_Avoid_: OTLP headers

**Service name**:
The name that telemetry carries for the application that sent it. The application sets its own, so it is not a setting of
the system configuration.
_Avoid_: Application name

**Telemetry part**:
One of the four parts of telemetry that start at a container's start: tracing, log export, metrics and
instrumentation. Log export is the part that sends log records through telemetry.
_Avoid_: Signal, when instrumentation could be meant; logging, for log export

**Span text**:
The name, the status message and the attributes of a span in a trace, and the name and the attributes of an event
recorded on a span, such as an event that records an error or one that repeats a log record. Any other text, such as
that of a log record in exported logs or application log output, of a metric or of the source of the telemetry, is not
span text.
_Avoid_: Span attribute, when a name or a status message is meant too

## Service records

**Coach**:
The user a service record names as the one who delivered its on-site job-coaching service. Starting a record captures
the current user as its coach; whether the user who creates a record can differ from its coach is not yet decided.

**Participant**:
The person who receives a service a coach delivers. Every service record is associated with the participant receiving
the service. Participant management, and which source owns participant information, are separate questions not yet
decided.

**Service record**:
The documentation of one on-site job-coaching service a coach delivered to a participant: the participant, the coach,
the service start and end times, and four optional narratives. It documents one service event, not the monthly progress
report a paper form represents. In full, an **on-site service record**. Requirement area `ONSITE`.

**Authorized user**:
A user whom the governing authorization permits to perform the operation in question. For a service record, that is
the user whose own record it is, as PREETS-ONSITE-005 limits access.

**Server-dependent data-input form**:
A form in a record-entry workflow that depends on communicating with the server, such as the service-record form.
Requirement area `INPUT`, which keeps its earlier `ONSITE` IDs.

**Connectivity failure**:
A loss of a server-dependent data-input form's communication with the server while the form is in use. Which failures
count, and after how long, are not yet decided (PREETS-ONSITE-009).

**Restored connectivity**:
The return of that communication after a connectivity failure. When connectivity counts as restored is not yet decided
(PREETS-ONSITE-009).

**Heartbeat**:
A communication a server-dependent data-input form sends the server on its own while the form is in use, through
which it detects a connectivity failure and restored connectivity. A heartbeat is non-renewing, so it is never
qualifying activity, and its answer never confirms that a record was saved. PREETS-ONSITE-009 sets it, and also calls
heartbeats automatic connection checks.
_Avoid_: Ping, health check

**Ordinary view**:
Any place the normal workflow shows a user records, such as their list of service records or one opened record. A
direct request that bypasses the normal workflow does not go through an ordinary view.

## Protected data

**PHI**:
Protected health information. Pre-ETS handles all non-trivial product data as PHI, whether or not each datum meets
HIPAA's legal definition: identities, service records, narratives, associations, drafts, deleted records, exports,
backups and identifying telemetry. Data whose status is uncertain is PHI unless a separately approved policy excludes
it. Requirement area `HIPAA`.

**ePHI**:
PHI in electronic form.

## Verification

**Test seam**:
A route, switch, hook or fixture endpoint in shipped code that exists only so a test can observe or set up something,
while no production path shows the same fact, as the `pathable-engineering` plugin's `plan-verification` skill defines
it in its `test-seams.md` reference. The planning file's Test seams section lists the open ones.

**Test seam path prefix**:
The path prefix under which every test seam is a route, as the planning file's Test seams section sets it. Production
ingress blocks every path under it (PREETS-INFRA-001).

## Approved policies

Each term here names a policy or decision that a person approves outside the requirements; a requirement enforces it
without setting its content.

**Approved access-rights policy**:
The rules, such as roles, revocation and support access, that decide who may read or change ePHI.
PREETS-HIPAA-002 enforces it.

**Approved authentication assurance**:
The strength of identity verification, such as the authentication factors and assurance level, that a person or
program must pass before accessing ePHI. PREETS-HIPAA-002 verifies identity under it.

**Approved permitted-use policy**:
The purposes, recipients, role-based data needs and minimum-necessary limits for using and disclosing PHI.
PREETS-HIPAA-003 enforces it.

**Approved risk-based audit coverage**:
The activity involving ePHI, chosen from a risk assessment, that the software must record for examination.
PREETS-HIPAA-004 records activity within it.

**Approved integrity controls**:
The record-integrity and transmission-integrity controls that protect ePHI from improper change. PREETS-HIPAA-005
applies them.

**Approved write-failure and concurrency outcomes**:
What an interrupted or conflicting write of a protected record does. PREETS-HIPAA-005 preserves integrity under them.

**Approved application confidentiality safeguards**:
The encryption, or approved alternative, and other controls that protect ePHI in the application's inputs, client
storage, exports and transfers. PREETS-HIPAA-006 applies them.

**Approved emergency authorization**:
The authorization, with its tenant and record scope and its expiry, that lets a requester retrieve ePHI in an
emergency. PREETS-HIPAA-008 enforces it.

**Approved retention policy**:
The retention, hold and disposal rules for application records. PREETS-HIPAA-011 enforces it.

**Approved application copy scope**:
The application records and copies that one authorized disposal removes. PREETS-HIPAA-011 disposes within it.

**Approved rights-fulfillment authorization**:
The authorization that lets a requester retrieve, copy or amend records, or obtain an accounting of disclosures, for an
individual. PREETS-HIPAA-012 enforces it.

**Approved designated-record-set scope**:
The records the product maintains as a designated record set for a covered entity. PREETS-HIPAA-012 applies within it.

**Accounting window**:
The period before an individual's request that an accounting of disclosures covers: up to six years, with the
exceptions that 45 CFR 164.528(a) sets. PREETS-HIPAA-012 applies it.

**Approved backup scope**:
The protected data and associations that infrastructure backups copy. PREETS-HIPAA-007 backs up within it.

**Approved recovery targets**:
The backup frequency, permitted data-loss window and restore-time target for recovery after loss of the primary data
store. PREETS-HIPAA-007 meets them.

**Approved infrastructure confidentiality protections**:
The encryption, or approved alternative, and access controls that protect ePHI in deployed storage, backups and
infrastructure transport, and the keys for them. PREETS-INFRA-003 enforces them.

**Approved copy retention policy**:
The retention, hold and disposal rules for the storage and backup copies that infrastructure owns. PREETS-INFRA-004
enforces it.

**Approved infrastructure copy scope**:
The storage and backup copies that one authorized infrastructure disposal removes. PREETS-INFRA-004 disposes within it.

**Approved post-restore disposal handling**:
What recovery does with records disposed of after the recovery point of the backup it restores, before restored data
becomes available. PREETS-INFRA-004 applies it.
