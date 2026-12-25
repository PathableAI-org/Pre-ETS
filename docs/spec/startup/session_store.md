---
title: Session store settings
---

# The session store's settings

The session store's contribution to the [system configuration](system_configuration.md): the session store address and
the session store password. Session admission, session lifetime and sign-in all reach the session store, so the session
store, not any one of them, is these settings' setting owner. It also contributes the session store to the [startup
health checks](health_checks.md). Their value rules are properties in plain words and tables of named examples, reviewed
and not tool-checked, for tests of the code to derive from. Each claim's sentence is in the [claim
map](README.md#claim-map).

## The stages that use them

The checked encoding of this table is `stageRequires` and `stageUses` in
[system/start.md](../system/start.md#settings-each-stage-requires-and-uses).

| Stage                       | Settings                                      |
| --------------------------- | --------------------------------------------- |
| Check session store         | Session store address, session store password |
| Admit session               | Session store address, session store password |
| Match sign-in transaction   | Session store address, session store password |
| Consume sign-in transaction | Session store address, session store password |
| Establish session           | Session store address, session store password |

- Every stage that reads or writes the session store, or checks that it answers, requires the session store address, in
  every resolution mode, so every system configuration requires it. Those stages also use the session store password
  when it is set, once the address gives a value. The Sign-in handler and logout reach the session store too, and use
  only the session store address, which every system configuration requires, and the session store password when it is
  set, once the address gives a value.

## The settings in the model

The session store owns two settings, neither with a default. The session store address depends on no other setting and is
required in every system configuration. The session store password depends on the address, because whether a password
may be sent depends on how the address says the connection is protected: it is optional, and used whenever the address
gives a value. The model does not tell their values apart. This contribution constrains `required`, `used` and `given`
of the system configuration for its own settings only.

```alloy
module startup/session_store
open startup/system_configuration
open startup/health_checks

one sig SessionStoreOwner extends Owner {}

sig SessionStoreAddressValue {}
sig SessionStorePasswordValue {}

one sig SessionStoreAddress extends Setting {} {
  owner = SessionStoreOwner and no dependsOn and no default
}
one sig SessionStorePassword extends Setting {} {
  owner = SessionStoreOwner and dependsOn = SessionStoreAddress and no default
}

-- kept by each setting's value rule: a valid setting holds a value of its type
fact sessionStoreValues {
  all c: SystemConfiguration {
    c.given[SessionStoreAddress] in SessionStoreAddressValue
    c.given[SessionStorePassword] in SessionStorePasswordValue
  }
}

-- kept by every stage that reaches the session store needing its address, and using its password once the address
-- gives a value
fact sessionStoreRequiresAndUses {
  all c: SystemConfiguration {
    SessionStoreAddress in c.required
    SessionStorePassword not in c.required
    SessionStorePassword in c.used iff some c.given[SessionStoreAddress]
  }
}

-- the session store, as an external service a start checks
one sig SessionStoreService extends ExternalService {} { address = SessionStoreAddress }
```

Every system configuration requires the session store address, so every deployment is configured to use its session
store, and every container's start checks it, in every resolution mode and with telemetry on or off (SPEC-START-002).

```alloy
-- SPEC-START-002
check everyDeploymentConfiguresItsSessionStore {
  all c: SystemConfiguration | valid[c] implies SessionStoreService in configuredServices[c]
} for 2
```

The request phase takes a session store, not an address, as the [request environment](../request/environment.md) holds
it. The [phase boundary](../system/start.md#what-each-built-environment-holds) checks that every environment a valid result
builds has one, and runs a witness that a result builds an environment.

Valid system configuration with no password, which gives the password as absent, and with a password, show the facts
are satisfiable and each outcome is reachable.

```alloy
run validWithoutPassword {
  some c: SystemConfiguration | valid[c] and c.state[SessionStorePassword] = SettingUnset and no c.given[SessionStorePassword]
} for 2
run validWithPassword {
  some c: SystemConfiguration | valid[c] and some c.given[SessionStorePassword]
} for 2
```

## The session store's health check

The rules every check follows are the [startup health checks](health_checks.md)' properties. These are the session
store's own:

- The harmless request only reads. It never writes, changes or removes the record of a session or a sign-in transaction,
  because a new deployment starts beside one whose sessions are in the same store, and no step of a deployment touches
  them (PREETS-OPS-013 AC3).
- It is made at the session store address, with the session store password when valid system configuration gives one. A
  store that refuses the password, or asks for one when none is set, has not answered, and the reason is refused
  credentials. That holds too for a store that asks for no password and refuses the one it is given, because a service
  that refuses the container's own credentials has not answered (PREETS-OPS-006), and refused credentials is the reason
  PREETS-OPS-010 AC5 gives for it. The check knows only what the store replies, so a store that accepts a password it
  does not ask for has answered.

SPEC-START-005 and SPEC-START-007: each example is a failed check with the settings shown.

| Session store address        | Session store password | Output names  | Never carries                  |
| ---------------------------- | ---------------------- | ------------- | ------------------------------ |
| `rediss://192.0.2.10:6379`   | `secret`               | Session store | `192.0.2.10`, `6379`, `secret` |
| `redis://store.example.test` | none                   | Session store | `store.example.test`           |

## Value rules

### Properties

SPEC-CONFIG-014 follows from the third property and SPEC-CONFIG-009 from the fourth; the others are the rules for the session store settings that
SPEC-CONFIG-004 applies:

- The session store address is required in every resolution mode and has no default: a deployment with no session store
  can admit no session, so a default address would only hide a missing setting.
- A session store address is a `redis://host[:port]` or `rediss://host[:port]` URL, and `rediss://` means TLS. It is
  [judged by the URL it parses to](system_configuration.md#how-settings-are-written). It has no other part and the
  session store's other options are not settable: a path, or a query or fragment that is not empty, makes it invalid. A
  host is any host that a `redis:` URL accepts, such as a hostname or an IPv4 or IPv6 address, and an IPv6 address is
  always written in brackets, with or without a port. An IPv4 address here is four decimal numbers from 0 to 255, with no
  leading zeros, separated by dots. Any other host outside brackets is a name, as a `redis:` URL keeps the host as
  written. A port, when written, is from 1 to 65535. Letter case doesn't matter. Operators would notice which addresses
  are refused; this is kept free to change, because the form belongs to how a deployment reaches its store.
- A session store password is never sent over a connection that is not protected in transit (PREETS-SECURITY-004),
  which needs the service verified as the one the address names before the password is sent. A `rediss://` connection is
  verified as the host its address names, and no setting turns that verification off. So a set password with a
  `redis://` address makes the password invalid, unless the address's host is [a loopback
  host](system_configuration.md#how-settings-are-written). The password is the invalid setting, and it depends on
  the address, so it is judged once the address gives a value, and the address never becomes invalid because of it
  (SPEC-CONFIG-014). This is stricter than the requirement in three ways. The requirement accepts refusing the connection instead of the
  start; system configuration is fixed for the deployment's lifetime, so a password the address cannot carry could never
  be sent, and refusing the start names it in the process output. The requirement also allows protection by the hosting
  platform, and a same-machine connection to a host that is not loopback, such as another container on the same host;
  the application cannot detect either, so such a deployment uses `rediss://`.
- A session store address never carries a user name or password: one that does is invalid, as tenant resolution refuses
  a request host that carries credentials. An empty user name or password, as in `redis://@host`, is none. The session
  store password is its own setting, so a credential sits only in a credential setting and the address is never one.
  Operators would notice this choice, since they write the address. It is kept free to change, not promised, because
  PREETS-OPS-010 AC4 already promises what operators rely on, no credential in what a failed start reports. Keeping
  credentials out of the address does not make it fit to show: an address may hold an IP address or a port, which
  PREETS-SECURITY-003 AC2 keeps out of application log output.
- The session store password is optional, so a session store that asks for none needs none. Whether a store asks for a
  password is a deployment's choice, so this is kept free to change. A set password must not be empty, as every set
  setting must not be. It is used exactly as given, whitespace included, and is any non-empty text. These rules never judge a password by whether the session store accepts it (SPEC-CONFIG-008).

### Named examples

The session store settings are independent of the resolution mode, so these examples take a configuration that is
otherwise valid.

| Session store address                    | Session store password | Valid? | Why                                                 |
| ---------------------------------------- | ---------------------- | ------ | --------------------------------------------------- |
| `redis://store.example.test`             | none                   | Yes    | A host, and no password                             |
| `redis://store.example.test:6379`        | none                   | Yes    | A host and a port                                   |
| `rediss://store.example.test:6379`       | set                    | Yes    | TLS, so a password is allowed                       |
| `redis://Store.Example.Test`             | none                   | Yes    | Letter case doesn't matter                          |
| `redis://192.0.2.10:6379`                | none                   | Yes    | An IPv4 address is a host                           |
| `redis://[2001:db8::10]:6379`            | none                   | Yes    | An IPv6 address, in brackets before a port          |
| `redis://[2001:db8::10]`                 | none                   | Yes    | An IPv6 address is in brackets with no port too     |
| `redis://2001:db8::10`                   | none                   | No     | An IPv6 address with no brackets                    |
| `redis://localhost`                      | set                    | Yes    | A password is allowed to a loopback host            |
| `redis://127.0.0.1`                      | set                    | Yes    | A loopback host                                     |
| `redis://127.1`                          | set                    | No     | A name, not an IPv4 address, so not a loopback host |
| `redis://store.example.test`             | set                    | No     | The password is not protected in transit            |
| `redis://not a host`                     | set                    | No     | The address is named; the password waits for it     |
| `store.example.test:6379`                | none                   | No     | Not a session store scheme                          |
| `http://store.example.test`              | none                   | No     | Not a session store scheme                          |
| `redis://store.example.test/0`           | none                   | No     | No path or other options                            |
| `redis://store.example.test/`            | none                   | No     | A lone slash is a path                              |
| `redis://store.example.test?`            | none                   | Yes    | An empty query is none                              |
| none                                     | set                    | No     | Every deployment needs its session store            |
| empty                                    | none                   | No     | Present but empty is invalid                        |
| ` redis://store.example.test`            | none                   | Yes    | A URL parser drops surrounding spaces               |
| `redis://store.example.test:99999`       | none                   | No     | A port is from 1 to 65535                           |
| `redis://store.example.test:port`        | none                   | No     | A port is digits                                    |
| `redis://store.example.test:0`           | none                   | No     | A port is from 1 to 65535                           |
| `redis://store.example.test:06379`       | none                   | Yes    | The URL it parses to has port 6379                  |
| `redis://store.example.test:`            | none                   | Yes    | An empty port is no port                            |
| `redis://@store.example.test`            | none                   | Yes    | An empty user name is no user name                  |
| `redis://:6379`                          | none                   | No     | An address names a host                             |
| `redis://user:secret@store.example.test` | none                   | No     | An address never carries a user name or password    |
| `redis://not a host`                     | none                   | No     | Not a host                                          |
| `rediss://store.example.test`            | empty                  | No     | A set password must not be empty                    |
| `rediss://store.example.test`            | ` secret`              | Yes    | A password is used exactly as given                 |

## What valid system configuration gives

- Valid system configuration gives the stages after Validate system configuration its session store address and
  password.

## Limits

- **Rules, not models.** The value rules, the named examples and the rules for the session store's health check here are
  reviewed and not tool-checked, for tests of the code to derive from. The model tells no two addresses or passwords
  apart.
- **Not covered:** how the session store's records are kept apart from other data in it.
