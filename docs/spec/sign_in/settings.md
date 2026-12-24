---
title: Sign-in settings
---

# Sign-in's settings

Sign-in's contribution to the [system configuration](../startup/system_configuration.md): the sign-in transaction
lifetime. Its value rules are properties in plain words and tables of named examples, reviewed and not tool-checked,
for tests of the code to derive from.
Each claim's sentence is in the [claim map](README.md#claim-map).

## The stages that use it

The checked encoding of this table is `stageRequires` and `stageUses` in
[system/start.md](../system/start.md#settings-each-stage-requires-and-uses).

| Stage                       | Settings                     |
| --------------------------- | ---------------------------- |
| Consume sign-in transaction | Sign-in transaction lifetime |

- The Sign-in handler, not a stage, writes the transaction with its lifetime; Consume sign-in transaction uses the same
  sign-in transaction lifetime, so the setting is used whichever of them reads it first.

## The setting in the model

Sign-in owns one setting, the sign-in transaction lifetime. It depends on no other setting, is optional and used in every
system configuration, and defaults to the default sign-in transaction lifetime. The model does not tell its values
apart. This contribution constrains `required`, `used` and `given` of the system configuration for its own setting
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

-- kept by the sign-in transaction lifetime's value rule: a valid setting holds a lifetime
fact signInValues {
  all c: SystemConfiguration | c.given[SignInTransactionLifetime] in SignInTransactionLifetimeValue
}

-- kept by Consume sign-in transaction needing the lifetime, which has a default
fact signInRequiresAndUses {
  all c: SystemConfiguration | SignInTransactionLifetime in c.used - c.required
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
  same length as `10 minutes` and is valid. Any of the units `second`, `seconds`, `minute` and `minutes` goes with any
  number, so `1 minutes` and `2 minute` are valid.

### Named examples

The sign-in transaction lifetime is independent of the resolution mode, so its examples take a configuration that is
otherwise valid.

| Sign-in transaction lifetime | Valid? | Why                                         |
| ---------------------------- | ------ | ------------------------------------------- |
| none                         | Yes    | Not set, it is 10 minutes                   |
| 10 minutes                   | Yes    | The default, set                            |
| 2 minutes                    | Yes    | Shorter than the default                    |
| 1 second                     | Yes    | Any positive duration up to the default     |
| 10 minutes 1 second          | No     | Not a duration: one number and one unit     |
| 11 minutes                   | No     | Never longer than the default               |
| 0 seconds                    | No     | A sign-in transaction would never be live   |
| −1 minute                    | No     | A duration must be positive                 |
| `soon`                       | No     | Not a duration                              |
| empty                        | No     | Present but empty is invalid                |
| `600 seconds`                | Yes    | A duration in seconds, the default's length |
| `601 seconds`                | No     | Never longer than the default               |
| ` 2 minutes`                 | No     | Surrounding whitespace is invalid           |
| `1 minutes`                  | Yes    | Any unit goes with any number               |
| `2 minute`                   | Yes    | Any unit goes with any number               |

## What valid system configuration gives

### Properties

- Valid system configuration gives the stages after Validate system configuration its sign-in transaction lifetime.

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
  code to derive from. The model tells no two lifetimes apart.
- **Not covered:** which settings each handler reads
  ([issue 966](https://github.com/PathableAI-org/Pre-ETS/issues/966)); the callback origins setting
  ([issue 967](https://github.com/PathableAI-org/Pre-ETS/issues/967)).
