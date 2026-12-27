# Spec claims that tests do not fully protect

The record the [Tests](../.agents/planning.md#tests) section of the planning file names. The `formal-specs` plugin's
`claim-coverage` skill says when a claim is pending and what an accepted gap is.

## Pending claims

A claim whose code is not built and that no marked test holds. The change that adds the claim adds its row, and the
change that builds the code removes it. A row gives the claim ID, the part that waits (or "all") and what it waits for.

| Claim              | Part that waits                  | Waits for                                                                                 |
| ------------------ | -------------------------------- | ----------------------------------------------------------------------------------------- |
| SPEC-START-015     | all                              | The application starting through the startup pipeline, which only tests run               |
| SPEC-START-016     | The application's own start      | The application starting through the startup pipeline, which only tests run               |
| SPEC-START-017     | The application's own start      | The application starting through the startup pipeline, which only tests run               |
| SPEC-START-019     | The application's own start      | The application starting through the startup pipeline, which only tests run               |
| SPEC-START-020     | The application's own start      | The application starting through the startup pipeline, which only tests run               |
| SPEC-START-023     | all                              | A start that writes its process output, with those values taken out of a failure's detail |
| SPEC-START-024     | all                              | A Start logging stage                                                                     |
| SPEC-START-025     | The application's own start      | The application starting through the startup pipeline, which only tests run               |
| SPEC-START-026     | all                              | A tenant file check in the startup pipeline                                               |
| SPEC-START-027     | all                              | A tenant file check, and a start that writes its process output                           |
| SPEC-START-028     | all                              | A tenant file check, and a start that writes its process output                           |
| SPEC-START-029     | all                              | A tenant file check in the startup pipeline                                               |
| SPEC-START-030     | all                              | A start that writes its process output                                                    |
| SPEC-START-031     | all                              | A tenant file check in the startup pipeline                                               |
| SPEC-START-032     | all                              | A start that writes its process output                                                    |
| SPEC-START-033     | all                              | A start that writes its process output                                                    |
| SPEC-START-034     | all                              | A start that writes what it names                                                         |
| SPEC-START-035     | all                              | A start that writes its process output                                                    |
| SPEC-CONFIG-015    | The process output               | A start that writes its process output                                                    |
| SPEC-CONFIG-016    | The process output and telemetry | A start that writes its process output                                                    |
| SPEC-CONFIG-019    | The process output               | A start that writes its process output                                                    |
| SPEC-CONFIG-021    | The application's own start      | The application starting through the startup pipeline, which only tests run               |
| SPEC-CONFIG-022    | The application's own start      | The application starting through the startup pipeline, which only tests run               |
| SPEC-CONFIG-023    | The application's own start      | The application starting through the startup pipeline, which only tests run               |
| SPEC-CONFIG-024    | The application's own start      | The application starting through the startup pipeline, which only tests run               |
| SPEC-TELEMETRY-010 | all                              | A running container that reports telemetry it cannot deliver                              |
| SPEC-TELEMETRY-011 | all                              | A start that writes its process output                                                    |
| SPEC-TELEMETRY-012 | The application's own start      | The application starting through the startup pipeline, which only tests run               |
| SPEC-TELEMETRY-014 | The application's own start      | The application starting through the startup pipeline, which only tests run               |
| SPEC-TELEMETRY-015 | The application's own start      | The application starting through the startup pipeline, which only tests run               |
| SPEC-TELEMETRY-016 | The application's own start      | The application starting through the startup pipeline, which only tests run               |
| SPEC-TELEMETRY-017 | all                              | A running container that serves requests while its collector is lost                      |
| SPEC-TELEMETRY-018 | The application's own start      | The application starting through the startup pipeline, which only tests run               |
| SPEC-SYS-003       | all                              | Tests that read what the server and the browser export and write                          |
| SPEC-SYS-004       | all                              | Tests that observe what a container sends to each kind of service                         |
| SPEC-SYS-005       | all                              | Tests that observe what a container sends to an address a service gave it                 |
| SPEC-SYS-006       | all                              | Tests that observe how a container reaches its session store                              |
| SPEC-PIPE-005      | The application's own start      | The application starting through the startup pipeline, which only tests run               |
| SPEC-LOGGING-006   | all                              | A Start logging stage and log export                                                      |

The claims accepted before this record began have not been sorted yet, so a missing row does not show that a claim's code
is built.

## Accepted gaps

A claim, or a part of one, that the person agreed to leave open to a likely mistake, as `claim-coverage` defines one. A
gap that only an unlikely mistake gets through is reported in review and has no row here. Only the person accepts one,
one claim at a time. A row gives the claim ID, the part left open, the reason, and who accepted it and when. The change
that protects or retires the claim removes the row.

None recorded.
