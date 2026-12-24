---
title: Sign-in settings
---

# Sign-in's settings

Sign-in's contribution to the [system configuration](../startup/system_configuration.md): the sign-in transaction
lifetime and the callback origins. Its value rules are properties in plain words and tables of named examples, reviewed and not tool-checked,
for tests of the code to derive from.
Each claim's sentence is in the [claim map](README.md#claim-map).

## The stages that use it

The checked encoding of this table is `stageRequires` and `stageUses` in
[system/start.md](../system/start.md#settings-each-stage-requires-and-uses).

| Stage                       | Settings                                       |
| --------------------------- | ---------------------------------------------- |
| Consume sign-in transaction | Sign-in transaction lifetime, callback origins |

- The Sign-in handler, not a stage, writes the transaction with its lifetime; Consume sign-in transaction uses the same
  sign-in transaction lifetime, so the setting is used whichever of them reads it first. The callback origins are used the same way: the Sign-in handler reads them, and the table names them on this stage so that a bad value fails the start, never a sign-in.

## The settings in the model

Sign-in owns two settings, the sign-in transaction lifetime and the callback origins. Neither depends on another setting.
Both are optional and used in every system configuration: the lifetime defaults to the default sign-in transaction
lifetime and the callback origins to none. The model does not tell their values apart. This contribution constrains `required`, `used` and `given` of the system configuration for its own setting
only.

```alloy
module sign_in/settings
open startup/system_configuration
open request/environment

one sig SignInOwner extends Owner {}

one sig DefaultSignInTransactionLifetime extends SignInTransactionLifetimeValue {}

one sig SignInTransactionLifetime extends Setting {} {
  owner = SignInOwner and no dependsOn and default = DefaultSignInTransactionLifetime
}

sig CallbackOriginsValue {}
one sig NoCallbackOrigins extends CallbackOriginsValue {}

one sig CallbackOrigins extends Setting {} {
  owner = SignInOwner and no dependsOn and default = NoCallbackOrigins
}

-- kept by each setting's value rule: a valid setting holds a value of its type
fact signInValues {
  all c: SystemConfiguration {
    c.given[SignInTransactionLifetime] in SignInTransactionLifetimeValue
    c.given[CallbackOrigins] in CallbackOriginsValue
  }
}

-- kept by Consume sign-in transaction needing the lifetime and the callback origins, which each have a default
fact signInRequiresAndUses {
  all c: SystemConfiguration | (SignInTransactionLifetime + CallbackOrigins) in c.used - c.required
}
```

The request phase takes the sign-in transaction lifetime from the [request environment](../request/environment.md). The
[phase boundary](../system/start.md#what-each-built-environment-holds) checks that every environment a valid result builds
holds one (SPEC-CONFIG-005), and runs a witness that a result builds an environment.

Valid system configuration with no lifetime set gives the default, and one with an invalid lifetime names it, so the
facts are satisfiable and each outcome is reachable.

```alloy
run defaultLifetimeGiven {
  some c: SystemConfiguration | valid[c] and c.state[SignInTransactionLifetime] = SettingUnset
    and c.given[SignInTransactionLifetime] = DefaultSignInTransactionLifetime
} for 2
run invalidLifetimeNamed {
  some c: SystemConfiguration | c.state[SignInTransactionLifetime] = SettingInvalid and SignInTransactionLifetime in named[c]
} for 2
```

Valid system configuration with no callback origins set gives none, and one with invalid callback origins names them.

```alloy
run noCallbackOriginsGiven {
  some c: SystemConfiguration | valid[c] and c.state[CallbackOrigins] = SettingUnset
    and c.given[CallbackOrigins] = NoCallbackOrigins
} for 2
run invalidCallbackOriginsNamed {
  some c: SystemConfiguration | c.state[CallbackOrigins] = SettingInvalid and CallbackOrigins in named[c]
} for 2
```

## Sign-in transaction lifetime

### Properties

SPEC-CONFIG-007 follows from these properties, and SPEC-CONFIG-005 from these and those under
[what valid system configuration gives](#what-valid-system-configuration-gives):

- The sign-in transaction lifetime is optional in every resolution mode, and the same for every tenant.
- The default sign-in transaction lifetime is 10 minutes.
- A sign-in transaction lifetime that is set must be a positive duration no longer than the default sign-in transaction
  lifetime. System configuration with any other value is not valid. Configuration may shorten a sign-in transaction's
  life but never extend it, so no sign-in transaction stays open longer than the design was reviewed for.
- Users would notice the sign-in transaction lifetime: a user who takes longer than it at the identity provider is sent
  back to sign in again. It is kept free to change, not promised, because its value is tuning and its upper bound is a
  security choice that may move.
- A sign-in transaction lifetime is written as a duration, as the
  [shared rules](../startup/system_configuration.md#how-settings-are-written) say, such as `10 minutes`; `600 seconds` is the
  same length as `10 minutes` and is valid.

### Named examples

The sign-in transaction lifetime is independent of the resolution mode, so its examples take a configuration that is
otherwise valid.

| Sign-in transaction lifetime | Valid? | Why                                          |
| ---------------------------- | ------ | -------------------------------------------- |
| none                         | Yes    | Not set, it is 10 minutes                    |
| 10 minutes                   | Yes    | The default, set                             |
| 2 minutes                    | Yes    | Shorter than the default                     |
| 1 second                     | Yes    | Any positive duration up to the default      |
| 10 minutes 1 second          | No     | Never longer than the default, by any amount |
| 11 minutes                   | No     | Never longer than the default                |
| 0 seconds                    | No     | A sign-in transaction would never be live    |
| −1 minute                    | No     | A duration must be positive                  |
| `soon`                       | No     | Not a duration                               |
| empty                        | No     | Present but empty is invalid                 |
| `600 seconds`                | Yes    | A duration in seconds, the default's length  |
| `601 seconds`                | No     | Never longer than the default                |
| ` 2 minutes`                 | No     | Surrounding whitespace is invalid            |

## Callback origins

### Properties

SPEC-CONFIG-004 applies these properties:

- The callback origins are optional in every resolution mode, and the same for every tenant. When unset they are none:
  no tenant has a callback origin.
- Set callback origins are written as a JSON object from a tenant alias to that tenant's callback origin. A callback
  origin is an absolute URL that is an origin, with a scheme and a host and no path. Any other value is invalid: text
  that is not a JSON object, a key that is not a tenant alias, a value that is not an origin, and an empty value. Because
  the setting is used in every system configuration, a bad value fails the start rather than a sign-in.
- Operators would notice which values are refused, since they write the setting. It is kept free to change, not
  promised, because which origins a deployment allows is its own choice.

### Named examples

The callback origins are independent of the resolution mode, so their examples take a configuration that is otherwise
valid.

| Callback origins                                          | Valid? | Why                           |
| --------------------------------------------------------- | ------ | ----------------------------- |
| none                                                      | Yes    | Not set, no tenant has one    |
| `{}`                                                      | Yes    | An object with no tenants     |
| `{"springfield":"https://springfield.example.test"}`      | Yes    | A tenant alias and an origin  |
| `{"springfield":"https://springfield.example.test/path"}` | No     | A callback origin has no path |
| `{"Spring field":"https://springfield.example.test"}`     | No     | A key is a tenant alias       |
| `springfield=https://springfield.example.test`            | No     | Not a JSON object             |
| empty                                                     | No     | Present but empty is invalid  |

## What valid system configuration gives

### Properties

- Valid system configuration gives the stages after Validate system configuration its sign-in transaction lifetime and
  its callback origins, which are none when unset.

SPEC-CONFIG-005 also follows from these properties:

- The sign-in transaction lifetime given is the one the system configuration sets, or the default sign-in transaction
  lifetime when it sets none. Setting 10 minutes and setting none give the same sign-in transaction lifetime.
- Every sign-in transaction lasts the sign-in transaction lifetime given, from the start that
  [sign-in's rules](rules.md#starting-a-sign-in-transaction) record.

### Named examples

Whatever the other settings, the sign-in transaction lifetime is given like this:

| Sign-in transaction lifetime | Gives      | Why                                      |
| ---------------------------- | ---------- | ---------------------------------------- |
| none                         | 10 minutes | The default sign-in transaction lifetime |
| 10 minutes                   | 10 minutes | The same as setting none                 |
| 2 minutes                    | 2 minutes  | The sign-in transaction lifetime set     |

## Limits

- **Rules, not models.** The value rules and named examples here are reviewed and not tool-checked, for tests of the
  code to derive from. The model tells no two lifetimes, and no two callback origins, apart.
- **Not covered:** which settings the handler input types carry.
