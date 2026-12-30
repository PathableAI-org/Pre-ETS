# Spec claims that tests do not fully protect

The record the [Tests](../.agents/planning.md#tests) section of the planning file names. The `requirements` plugin's
`claim-coverage` skill says when a claim is pending and what an accepted gap is.

## Pending claims

A claim whose code is not built and that no marked test holds. The change that adds the claim adds its row, and the
change that builds the code removes it. A row gives the claim ID, the part that waits (or "all") and what it waits for.

Tests of today's application, such as the settings tests in `packages/frontend-services/tests/lib/config.test.ts`, cite
no claim, even where a claim states the rule they protect. So where a row names only the startup pipeline, or a claim has no
row, that does not show that a cited test protects the application's own start.

| Claim              | Part that waits                                                                                                                                                      | Waits for                                                                          |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| SPEC-START-001     | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-START-008     | all                                                                                                                                                                  | A startup pipeline that starts telemetry before it judges the other settings       |
| SPEC-START-010     | all                                                                                                                                                                  | A startup pipeline that starts each part of telemetry even when another part fails |
| SPEC-START-011     | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-START-015     | all                                                                                                                                                                  | The application starting through the startup pipeline, which only tests run        |
| SPEC-START-016     | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-START-017     | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-START-019     | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-START-020     | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-START-024     | all                                                                                                                                                                  | A Start logging stage                                                              |
| SPEC-START-025     | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-START-025     | In the startup pipeline, a start with no service name, or with a bad value in a variable the spec does not list                                                      | A startup pipeline that judges only the settings the spec lists                    |
| SPEC-START-025     | In the startup pipeline, a start in a local development environment with a session store password or collector headers and an unencrypted address on another machine | A startup pipeline that judges an address by the environment                       |
| SPEC-START-026     | all                                                                                                                                                                  | A tenant file check in the startup pipeline                                        |
| SPEC-START-029     | all                                                                                                                                                                  | A tenant file check in the startup pipeline                                        |
| SPEC-START-031     | all                                                                                                                                                                  | A tenant file check in the startup pipeline                                        |
| SPEC-START-036     | all                                                                                                                                                                  | A start that writes its process output                                             |
| SPEC-START-037     | all                                                                                                                                                                  | A start that writes its process output                                             |
| SPEC-START-038     | all                                                                                                                                                                  | A start that writes its process output                                             |
| SPEC-HEALTH-001    | all                                                                                                                                                                  | A health check that reports every failure of every service it is given             |
| SPEC-HEALTH-002    | all                                                                                                                                                                  | A health check that reports every failure of every service it is given             |
| SPEC-CONFIG-004    | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-CONFIG-004    | The log level, tenant resolution, sign-in and cache lifetime settings                                                                                                | A startup pipeline that judges them                                                |
| SPEC-CONFIG-008    | The settings the startup pipeline does not read yet, such as the configuration directory                                                                             | A startup pipeline that judges them                                                |
| SPEC-CONFIG-024    | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-CONFIG-025    | all                                                                                                                                                                  | Tests that observe where a container sends a credential                            |
| SPEC-CONFIG-026    | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-CONFIG-027    | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-CONFIG-028    | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-CONFIG-031    | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-TELEMETRY-006 | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-TELEMETRY-006 | Header names that differ only in case                                                                                                                                | A startup pipeline that gives one header for names that differ only in case        |
| SPEC-TELEMETRY-010 | all                                                                                                                                                                  | A running container that reports telemetry it cannot deliver                       |
| SPEC-TELEMETRY-011 | all                                                                                                                                                                  | A start that writes its process output                                             |
| SPEC-TELEMETRY-012 | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-TELEMETRY-014 | A malformed collector endpoint, in the application's own start                                                                                                       | The application starting through the startup pipeline, which only tests run        |
| SPEC-TELEMETRY-017 | all                                                                                                                                                                  | A running container that serves requests while its collector is lost               |
| SPEC-TELEMETRY-018 | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-SYS-003       | all                                                                                                                                                                  | Tests that read what the server and the browser export and write                   |
| SPEC-SYS-007       | all                                                                                                                                                                  | Tests that observe what a container sends to each kind of service                  |
| SPEC-SYS-008       | all                                                                                                                                                                  | Tests that observe what a container sends to an address a service gave it          |
| SPEC-SYS-009       | all                                                                                                                                                                  | Tests that observe how a container reaches its session store                       |
| SPEC-SYS-010       | all                                                                                                                                                                  | Tests that observe what a container sends to a service it cannot verify            |
| SPEC-SYS-011       | all                                                                                                                                                                  | Tests that observe what a container sends when a protected connection fails        |
| SPEC-PIPE-005      | The application's own start                                                                                                                                          | The application starting through the startup pipeline, which only tests run        |
| SPEC-LOGGING-006   | all                                                                                                                                                                  | A Start logging stage and log export                                               |

The claims accepted before this record began have not been sorted yet, so a missing row does not show that a claim's code
is built.

## Accepted gaps

A claim, or a part of one, that the person agreed to leave open to a likely mistake, as `claim-coverage` defines one. A
gap that only an unlikely mistake gets through is reported in review and has no row here. Only the person accepts one,
one claim at a time. A row gives the claim ID, the part left open, the reason, and who accepted it and when. The change
that protects or retires the claim removes the row.

None recorded.
