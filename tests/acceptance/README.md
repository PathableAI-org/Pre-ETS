# Operator-boundary acceptance tests

These scenarios start the application's production build as one process, the way an operator does, and judge it only by
what an operator has. They are separate from the requirements BDD in [`tests/bdd`](../bdd/) and share no code with it
or with any workspace under `packages/`.

## Layout

| Path                                    | Holds                                                                |
| --------------------------------------- | -------------------------------------------------------------------- |
| `startup/*.feature`                     | Features, one folder for each phase                                  |
| `steps/arrange.steps.ts`                | `Given`: what a scenario sets up outside the process                 |
| `steps/run.steps.ts`                    | `When`: the one thing done to the application                        |
| `steps/observe.steps.ts`                | `Then`: what an operator observes                                    |
| `support/application.ts`                | The start command and the application's setting names and formats    |
| `support/services.ts`                   | The services a step may name, each started with Testcontainers       |
| `support/testcontainers-environment.ts` | What Testcontainers needs, such as where Docker listens              |
| `support/check-steps.ts`                | Fails on a step with no definition, before anything starts           |
| `support/process-driver.ts`             | Starts the process, captures its output and says how the start ended |
| `support/parameter-types.ts`            | The step vocabulary, as closed sets                                  |
| `support/workspace-settings.ts`         | The workspace's own settings, read from the test runner              |
| `support/world.ts`                      | What one scenario has arranged and observed                          |
| `support/hooks.ts`                      | Cleanup only                                                         |

## Run

Run from the repository root with Docker running. Nothing else needs to be started by hand.

```sh
pnpm test:acceptance                                 # builds the application, then runs every scenario
pnpm test:acceptance:tags "@preets-ops-006-ac1"      # runs what the tag expression selects, without building
```

A report, with the output of any process that failed a `Then` step, is written to `tests/acceptance/reports/acceptance.html`.
The first run pulls the service images, which [`compose.yaml`](../../compose.yaml) pins.

A new scenario is tagged with the spec claims it protects, such as `@SPEC-PIPE-005`, as the planning file's
[Tests](../../.agents/planning.md#tests) section says. A scenario that still cites an operations expectation keeps these
tags until it is moved: they name the area (`@preets-ops`) and the expectation (`@preets-ops-006`) on the feature, and
the criterion (`@preets-ops-006-ac1`) on the rule. This workspace does not use `@partial`: the rule tags show which
criteria have evidence, and the feature's description says what is not shown.

### Settings of the workspace

Set these in the shell that runs the tests. None is passed to the application.

| Setting                        | Default               | Meaning                                                   |
| ------------------------------ | --------------------- | --------------------------------------------------------- |
| `ACCEPTANCE_START_COMMAND`     | `pnpm start:frontend` | The command, run from the repository root, that starts it |
| `ACCEPTANCE_START_DEADLINE_MS` | `60000`               | How long a start may take before it is neither            |

For example, to see how a failed start is reported:

```sh
ACCEPTANCE_START_COMMAND=false pnpm test:acceptance
```

A start ends in one of three states: the process **exited**, it is **serving** (it answered an HTTP request with any
response), or **neither** happened by the deadline. Serving alone does not pass a scenario: `Then the container answers a
request without a server error` also refuses a first answer whose status is 500 or above.

### Check steps without running them

A dry run matches every step to a definition and starts nothing. Every run of the scenarios does it first, so
each run prints two summaries: the check's, in which every scenario is skipped, and then the run's. Cucumber counts
the cleanup hook as one of the steps. Given a
feature path, it checks that file alone, so a draft can be checked from anywhere:

```sh
pnpm --filter @pathableai/pre-ets-acceptance run dry
pnpm --filter @pathableai/pre-ets-acceptance run dry /absolute/path/to/draft.feature
```

A step that names something outside a closed set, such as `a mailbox that answers`, is reported as undefined and the
dry run fails, so no scenario starts anything.

## The rule for steps

Steps arrange things outside the process (services, directories, settings) and observe only its **output**, its **exit
status** and what its **port** answers. A step never reads or changes anything inside the application: no imports
from `packages/`, no test-only route, no reading its session store to learn what it did.

The process gets the scenario's settings, plus `PATH` and `HOME`, and nothing else from the shell. The application
itself still reads an env file in its own directory if there is one (`packages/frontend/.env.local`), and that can
supply a setting a scenario leaves unset. Remove it, or expect it to affect the result.

## Where knowledge of the application comes from

The workspace takes nothing from the application's source, so that a scenario cannot agree with the code merely
because it copied it. It may take what an operator is given: the root [`README.md`](../../README.md) and the
application's example environment file. The start command comes from the root README. Each application setting's name
comes from that README, or was found from the running process's own output, as the table says. The valid
tenant file is a copy of the static alias's file in `fixtures/tenant-config`, the directory the root README gives. Keep
such knowledge in `support/application.ts`.

| Application setting           | Where its name comes from                                        |
| ----------------------------- | ---------------------------------------------------------------- |
| `TENANT_CONFIG_DIR`           | The root README                                                  |
| `TENANT_RESOLUTION`           | The root README                                                  |
| `TENANT_STATIC_ALIAS`         | The root README                                                  |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | The process's output: a failed start names it                    |
| `OTEL_SERVICE_NAME`           | The process's output: a failed start names it                    |
| `REDIS_URL`                   | Guessed, then confirmed: the output shows the address it dialled |
| `PORT`                        | Guessed, then confirmed: the output prints the port it was given |

## Add things

**A scenario.** Write it in a feature under the phase's folder, tagged as above, reusing the steps there are. Then do a
dry run.

**A step.** Put it in the file for its kind: `Given` in `arrange`, `When` in `run`, `Then` in `observe`. Keep the rule
for steps. A `Given` that starts or creates something pushes its removal onto `this.cleanups`.

**A term to a parameter type.** A parameter type's terms are a list that the code is typed against. For `{service}` it
is the keys of `definitions` in `support/services.ts`; adding a service, below, adds its term. A new parameter type
goes in `support/parameter-types.ts`.

**A service.**

1. In `support/services.ts`, add an entry to `definitions`, keyed by the name a step uses: the `compose.yaml` service
   that pins its image, its port and how to tell that it is ready.
2. In `support/application.ts`, add the settings that point the application at it. The typecheck fails until you do.
