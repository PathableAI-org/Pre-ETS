# Tenant file check: when a start may go on with the tenant files it finds

A release can change the schema it parses tenant files with, so each start checks that this release can parse the tenant
files already in use. This file holds the check's rules. The [startup pipeline](pipeline.md) says when it runs, and the
[startup result](result.md) how a start ends when it fails. Each claim's sentence is in the
[claim map](README.md#container-start-claims).

It takes as given the configuration directory that valid system configuration gives. It hands on only that the check
passed: no request uses what a start read.

## Properties

SPEC-START-026, SPEC-START-029 and SPEC-START-031 follow from these properties:

- **What is checked.** Every tenant file in the configuration directory is read and parsed, in host mode and in static
  mode. Any other file there is left alone. In static mode the start also looks for the static alias's tenant file.
- **What passes.** A tenant file passes when it can be read and is valid by the rules this release parses it with for a
  request. A check with rules of its own could pass a file that every request then fails on. The check never contacts
  the identity provider a file names.
- **What fails a start.** The start fails when any tenant file is unreadable or malformed, or when the configuration
  directory is not usable, since then no file can be checked (SPEC-START-026). In static
  mode it also fails when the static alias has no tenant file, because every request that needs the tenant would fail
  (SPEC-START-031). In host mode a missing file is no failure: it means that there is no such tenant.
- **Tenant file check time limit.** The check has 10 seconds in total (SPEC-START-029). A start whose check runs out of
  time fails, because it has not shown that every file parses. The limit is one this spec names and not a setting. It keeps
  a slow disk from holding up a start with nothing reported. Operators would notice how long a start can wait. It is kept
  free to change, not promised, because the value is a starting choice and not a measured one.
- **What is reported.** The process output tells that the tenant file check failed, and the error it met, as the
  [startup result](result.md#what-a-start-writes-to-the-process-output) says (SPEC-START-036). A parser's error may name
  a field or repeat what it read. A tenant file holds no secret, only the key to look one up by, and what SPEC-SYS-003
  keeps out is kept out of the error like any other.
- **A start is judged once.** The check says that the files parsed when the container started, never that they still do. A
  file edited later is judged by each request that reads it.

## Named examples

Each example has valid system configuration, and services that accept.

| The configuration directory                                                               | Start     | Why                                       |
| ----------------------------------------------------------------------------------------- | --------- | ----------------------------------------- |
| Holds three valid tenant files                                                            | Completes | Every file passes                         |
| Holds no tenant file, in host mode                                                        | Completes | There is no tenant yet                    |
| Holds only `springfield`'s valid file, in static mode with the static alias `north-shore` | Fails     | The static alias has no tenant file       |
| Holds a valid file, and one with a field this release dropped and refuses                 | Fails     | The second is malformed for this release  |
| Holds a file that is not valid JSON and one that cannot be read                           | Fails     | One is malformed and the other unreadable |
| Holds a valid file that names an identity provider that is down                           | Completes | No provider is contacted                  |
| Does not exist                                                                            | Fails     | It is not usable                          |
| Cannot be read                                                                            | Fails     | It is not usable                          |
| Holds files that take more than 10 seconds to read                                        | Fails     | The check ran out of time                 |

## Limits

- **Rules, not models.** What makes a file valid and the time limit are reviewed and not tool-checked, for tests of the code
  to derive from. The [startup result](result.md) checks that a file that fails its check fails the start, with whether it
  fails taken as given.
- **Not covered:** in host mode, a tenant whose file is missing, because the files are the only list of tenants; and whether
  the files also parse under the release that this one replaces.
