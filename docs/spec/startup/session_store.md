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

The session store owns two settings, neither with a default. The session store address depends on no other setting and
is required in every system configuration. The session store password depends on the address, because a stage has
nowhere to send a password until the address gives a value: it is optional, and used whenever the address gives a
value. The model does not tell their values apart. This contribution constrains `required`, `used` and `given` of the
system configuration for its own settings only.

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

-- SPEC-CONFIG-004: kept by each setting's value rule: a valid setting holds a value of its type
fact sessionStoreValues {
  all c: SystemConfiguration {
    c.given[SessionStoreAddress] in SessionStoreAddressValue
    c.given[SessionStorePassword] in SessionStorePasswordValue
  }
}

-- SPEC-START-019, SPEC-CONFIG-004: kept by every stage that reaches the session store needing its address, and using its password once the address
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
store, and every container's start checks it, in every resolution mode and with telemetry on or off (SPEC-START-019).

```alloy
-- SPEC-START-019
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
-- SPEC-CONFIG-004
run validWithoutPassword {
  some c: SystemConfiguration | valid[c] and c.state[SessionStorePassword] = SettingUnset and no c.given[SessionStorePassword]
} for 2
-- SPEC-CONFIG-004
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
  store that refuses the password, or asks for one when none is set, has not answered. That holds too for a store that
  asks for no password and refuses the one it is given, because a service that refuses the container's own credentials has
  not answered (PREETS-OPS-006). The check knows only what the store replies, so a store that accepts a password it
  does not ask for has answered.

SPEC-SYS-003: each example is a failed check with the settings shown, whose error repeats the
address and the password. What the start reports carries none of the values shown, in the process output or through
telemetry.

| Session store address              | Session store password | Stage told          | Never carries                              |
| ---------------------------------- | ---------------------- | ------------------- | ------------------------------------------ |
| `rediss://192.0.2.10:6379`         | `secret`               | Check session store | `192.0.2.10`, `6379`, `secret`             |
| `rediss://store.example.test:6379` | `secret`               | Check session store | `6379`, `secret`; it may show the hostname |

## Value rules

### Properties

SPEC-CONFIG-026 follows from the second property, SPEC-CONFIG-021 from the third and SPEC-CONFIG-024 from the fifth; the others are the rules for the
session store settings that SPEC-CONFIG-004 applies:

- The session store address is required in every resolution mode and has no default: a deployment with no session store
  can admit no session, so a default address would only hide a missing setting.
- A session store address is a `redis://host[:port]` or `rediss://host[:port]` URL, and `rediss://` means TLS. It is
  [judged by the URL it parses to](system_configuration.md#how-settings-are-written). It has no other part and the
  session store's other options are not settable: a path, or a query or fragment that is not empty, makes it invalid (SPEC-CONFIG-026). A path often picks a database by its number, so
  one that was ignored could send a container to another database than the operator meant. A
  host is any host that a `redis:` URL accepts, such as a hostname or an IPv4 or IPv6 address, and an IPv6 address is
  always written in brackets, with or without a port. An IPv4 address here is four decimal numbers from 0 to 255, with no
  leading zeros, separated by dots. Any other host outside brackets is a name, as a `redis:` URL keeps the host as
  written. A port, when written, is from 1 to 65535. Letter case doesn't matter. Operators would notice which addresses
  are refused; this is kept free to change, because the form belongs to how a deployment reaches its store.
- A `redis://` address is invalid unless its host is a loopback host, with a password or without one
  (SPEC-CONFIG-021). So a developer's own session store needs neither TLS nor a password, and any other is reached
  over TLS, which PREETS-SECURITY-005 asks for. Operators would notice that such an address is refused. It is kept
  free to change, not promised, because it is stricter than that requirement: the application cannot tell where a host
  that is not a loopback host runs, nor whether the hosting platform protects the connection.
- The session store password is a [credential setting sent to a service](system_configuration.md#how-settings-are-written)
  at the session store address. Every valid address is one a password may be sent to.
- The session store address is the [address of an external service](system_configuration.md#how-settings-are-written), so
  one with a user name or password is invalid (SPEC-CONFIG-024). The session store password has a setting of its own.
- The session store password is optional, so a session store that asks for none needs none. Whether a store asks for a
  password is a deployment's choice, so this is kept free to change. An empty
  password is no password, as every empty setting is unset (SPEC-CONFIG-023). A set one is any text, and is used exactly
  as given, whitespace included. These rules never judge a password by whether the session store accepts it (SPEC-CONFIG-008).

### Named examples

The session store settings are independent of the resolution mode, so these examples take a configuration that is
otherwise valid.

| Session store address                     | Session store password | Valid? | Why                                                  |
| ----------------------------------------- | ---------------------- | ------ | ---------------------------------------------------- |
| `rediss://store.example.test`             | none                   | Yes    | A host, and no password                              |
| `rediss://store.example.test:6379`        | none                   | Yes    | A host and a port                                    |
| `rediss://store.example.test:6379`        | set                    | Yes    | TLS, so a password is allowed                        |
| `rediss://Store.Example.Test`             | none                   | Yes    | Letter case doesn't matter                           |
| `rediss://192.0.2.10:6379`                | none                   | Yes    | An IPv4 address is a host                            |
| `rediss://[2001:db8::10]:6379`            | none                   | Yes    | An IPv6 address, in brackets before a port           |
| `rediss://[2001:db8::10]`                 | none                   | Yes    | An IPv6 address is in brackets with no port too      |
| `rediss://2001:db8::10`                   | none                   | No     | An IPv6 address with no brackets                     |
| `redis://localhost`                       | set                    | Yes    | A password is allowed to a loopback host             |
| `redis://127.0.0.1`                       | set                    | Yes    | A loopback host                                      |
| `redis://127.1`                           | set                    | No     | A name, not an IPv4 address, so not a loopback host  |
| `redis://store.example.test`              | set                    | No     | Neither TLS nor a loopback host                      |
| `redis://store.example.test`              | none                   | No     | The same without a password                          |
| `redis://127.0.0.1:6379`                  | none                   | Yes    | A developer's own store, with no TLS and no password |
| `rediss://not a host`                     | set                    | No     | The address is named; the password waits for it      |
| `store.example.test:6379`                 | none                   | No     | Not a session store scheme                           |
| `http://store.example.test`               | none                   | No     | Not a session store scheme                           |
| `rediss://store.example.test/0`           | none                   | No     | No path or other options                             |
| `rediss://store.example.test/`            | none                   | No     | A lone slash is a path                               |
| `rediss://store.example.test?`            | none                   | Yes    | An empty query is none                               |
| none                                      | set                    | No     | Every deployment needs its session store             |
| empty                                     | none                   | No     | Empty is unset, and the address is required          |
| ` rediss://store.example.test`            | none                   | Yes    | A URL parser drops surrounding spaces                |
| `rediss://store.example.test:99999`       | none                   | No     | A port is from 1 to 65535                            |
| `rediss://store.example.test:port`        | none                   | No     | A port is digits                                     |
| `rediss://store.example.test:0`           | none                   | No     | A port is from 1 to 65535                            |
| `rediss://store.example.test:06379`       | none                   | Yes    | The URL it parses to has port 6379                   |
| `rediss://store.example.test:`            | none                   | Yes    | An empty port is no port                             |
| `rediss://@store.example.test`            | none                   | Yes    | An empty user name is no user name                   |
| `rediss://:6379`                          | none                   | No     | An address names a host                              |
| `rediss://user:secret@store.example.test` | none                   | No     | An address never carries a user name or password     |
| `rediss://not a host`                     | none                   | No     | Not a host                                           |
| `rediss://store.example.test`             | empty                  | Yes    | An empty password is no password                     |
| `rediss://store.example.test`             | ` secret`              | Yes    | A password is used exactly as given                  |

## What valid system configuration gives

- Valid system configuration gives the stages after Validate system configuration its session store address and
  password.

## Limits

- **Alloy checks are exhaustive within scope 2:** two system configurations, and two values each of the session store
  address and password. The check reads one configuration at a time and asks only whether a value is given, so a third of
  either adds no case.
- **Rules, not models.** The value rules, the named examples and the rules for the session store's health check here are
  reviewed and not tool-checked, for tests of the code to derive from. The model tells no two addresses or passwords
  apart.
- **Not covered:** how the session store's records are kept apart from other data in it.
