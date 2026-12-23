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
  when it is set. The Sign-in handler and logout reach the session store too, and use only the session store address,
  which every system configuration requires, and the session store password when it is set.

## The settings in the model

The session store owns two settings, neither depending on another and neither with a default. The session store
address is required in every system configuration; the session store password is optional and used in every system
configuration. The model does not tell their values apart. This contribution constrains `required`, `used` and `given`
of the system configuration for its own settings only.

```alloy
module startup/session_store
open startup/system_configuration
open startup/health_checks

one sig SessionStoreOwner extends Owner {}

sig SessionStoreAddressValue {}
sig SessionStorePasswordValue {}

one sig SessionStoreAddress, SessionStorePassword extends Setting {} {
  owner = SessionStoreOwner and no dependsOn and no default
}

-- kept by each setting's value rule: a valid setting holds a value of its type
fact sessionStoreValues {
  all c: SystemConfiguration {
    c.given[SessionStoreAddress] in SessionStoreAddressValue
    c.given[SessionStorePassword] in SessionStorePasswordValue
  }
}

-- kept by every stage that reaches the session store needing its address, and its password when it asks for one
fact sessionStoreRequiresAndUses {
  all c: SystemConfiguration {
    SessionStoreAddress in c.required
    SessionStorePassword in c.used - c.required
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
  credentials. That holds too for a store that asks for no password and refuses the one it is given: its operator set a
  password, so a store running without one is not the store they meant, and serving from it would leave every session
  unprotected with no sign of it. The check knows only what the store replies, so a store that accepts a password it
  does not ask for has answered. Operators would notice that an unneeded password can stop a start. It is kept free to
  change, not promised, because it follows from what the store replies.

SPEC-START-005 and SPEC-START-007: each example is a failed check with the settings shown.

| Session store address | Session store password | Output names  | Never carries                  |
| --------------------- | ---------------------- | ------------- | ------------------------------ |
| `192.0.2.10:6379`     | `secret`               | Session store | `192.0.2.10`, `6379`, `secret` |
| `store.example.test`  | none                   | Session store | `store.example.test`           |

## Value rules

### Properties

SPEC-CONFIG-009 follows from the third property; the others are the rules for the session store settings that
SPEC-CONFIG-004 applies:

- The session store address is required in every resolution mode and has no default: a deployment with no session store
  can admit no session, so a default address would only hide a missing setting.
- A session store address names a host, as a hostname, an IPv4 address or an IPv6 address, with an optional port. An
  IPv6 address is written in brackets when a port follows it. A port is digits from 1 to 65535, written without leading
  zeros. Letter case doesn't matter. A port of 0 or with leading zeros is refused, because an operator writes the
  address once and a stray zero is more likely a slip than a choice; a request host is written by clients, so tenant
  resolution tolerates leading zeros. How the address is written around its host and port, such as a scheme in front,
  and the session store's other options are not decided here. Operators would notice which addresses are refused; this
  is kept free to change, because the form belongs to how a deployment reaches its store.
- A session store address never carries a user name or password: one that does is invalid, as tenant resolution refuses
  a request host that carries credentials. The session store password is its own setting, so a credential sits only in a
  credential setting and the address is never one. Operators would notice this choice, since they write the address. It
  is kept free to change, not promised, because PREETS-OPS-010 AC4 already promises what operators rely on, no
  credential in what a failed start reports. Keeping credentials out of the address does not make it fit to show: an
  address may hold an IP address or a port, which PREETS-SECURITY-003 AC2 keeps out of application log output.
- The session store password is optional, so a session store that asks for none needs none. Whether a store asks for a
  password is a deployment's choice, so this is kept free to change. A set password must not be empty, as every set
  setting must not be. These rules never judge a password by whether the session store accepts it (SPEC-CONFIG-008).

### Named examples

The session store settings are independent of the resolution mode, so these examples take a configuration that is
otherwise valid.

| Session store address            | Session store password | Valid? | Why                                              |
| -------------------------------- | ---------------------- | ------ | ------------------------------------------------ |
| `store.example.test`             | none                   | Yes    | A host, and no password                          |
| `store.example.test:6379`        | set                    | Yes    | A host and a port                                |
| `Store.Example.Test`             | none                   | Yes    | Letter case doesn't matter                       |
| `192.0.2.10:6379`                | none                   | Yes    | An IPv4 address is a host                        |
| `[2001:db8::10]:6379`            | none                   | Yes    | An IPv6 address, in brackets before a port       |
| `2001:db8::10`                   | none                   | Yes    | An IPv6 address with no port                     |
| `2001:db8::10:6379`              | none                   | Yes    | An IPv6 address with no brackets has no port     |
| none                             | set                    | No     | Every deployment needs its session store         |
| empty                            | none                   | No     | Present but empty is invalid                     |
| `store.example.test:99999`       | none                   | No     | A port is from 1 to 65535                        |
| `store.example.test:port`        | none                   | No     | A port is digits                                 |
| `store.example.test:0`           | none                   | No     | A port is from 1 to 65535                        |
| `store.example.test:06379`       | none                   | No     | A port has no leading zeros                      |
| `:6379`                          | none                   | No     | An address names a host                          |
| `user:secret@store.example.test` | none                   | No     | An address never carries a user name or password |
| `not a host`                     | none                   | No     | Not a host                                       |
| `store.example.test`             | empty                  | No     | A set password must not be empty                 |

## What valid system configuration gives

- Valid system configuration gives the stages after Validate system configuration its session store address and
  password.

## Limits

- **Rules, not models.** The value rules, the named examples and the rules for the session store's health check here are
  reviewed and not tool-checked, for tests of the code to derive from. The model tells no two addresses or passwords
  apart.
- **Literal forms not decided here:** how the address is written around its host and port: a scheme, TLS, and
  the store's other options.
- **Not covered:** how the session store's records are kept apart from other data in it; each setting's external name.
