# Sign-in's settings

Sign-in's contribution to the [system configuration](../model/system_configuration.md): the sign-in transaction
lifetime. Its value rules are properties in plain words and tables of named examples, reviewed and not tool-checked,
for tests of the code to derive from. Each claim's sentence is in the
[claim map](../README.md#system-configuration-claims).

## The stages that use it

| Stage                       | Settings                     |
| --------------------------- | ---------------------------- |
| Consume sign-in transaction | Sign-in transaction lifetime |

- The Sign-in handler, not a stage, writes the transaction with its lifetime; Consume sign-in transaction uses the same
  sign-in transaction lifetime, so the setting is used whichever of them reads it first.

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
