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
| `support/world.ts`                      | What one scenario has arranged and observed                          |
| `support/hooks.ts`                      | Cleanup only                                                         |

## Run

Run from the repository root with Docker running. Nothing else needs to be started by hand.

```sh
pnpm test:acceptance                                 # builds the application, then runs every scenario
pnpm test:acceptance:tags "@preets-ops-006-ac1"      # runs what the tag expression selects, without building
```

A report, with the output of any process that did not serve, is written to `tests/acceptance/reports/acceptance.html`.
The first run pulls the service images, which [`compose.yaml`](../../compose.yaml) pins.

Tags name the area (`@preets-ops`) and the expectation (`@preets-ops-006`) on the feature, and the criterion
(`@preets-ops-006-ac1`) on the rule. This workspace does not use `@partial`: the rule tags show which criteria have
evidence, and the feature's description says what is not shown.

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
response), or **neither** happened by the deadline.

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
status** and whether its **port** answers. A step never reads or changes anything inside the application: no imports
from `packages/`, no test-only route, no reading its session store to learn what it did.

The process gets the scenario's settings, plus `PATH` and `HOME`, and nothing else from the shell. The application
itself still reads an env file in its own directory if there is one (`packages/frontend/.env.local`), and that can
supply a setting a scenario leaves unset. Remove it, or expect it to affect the result.

## Where knowledge of the application comes from

The workspace is written from what an operator is given: the root [`README.md`](../../README.md), the application's
example environment file and [`docs/`](../../docs/). Where those do not say, it is learned from the running process's
own output. It is never taken from the application's source, so that a scenario cannot agree with the code merely
because it copied it. Keep such knowledge in `support/application.ts`.

The example environment file was not read when this workspace was written, so these were learned from the process:

| Learned                                                     | How                                                        |
| ----------------------------------------------------------- | ---------------------------------------------------------- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` names the collector           | The failed start's output named it                         |
| `OTEL_SERVICE_NAME` is required with telemetry on           | The failed start's output named it                         |
| `REDIS_URL` names the session store, as `redis://host:port` | Tried names until the output showed the address it dialled |
| `PORT` sets the port the frontend listens on                | The output printed the port it was given                   |

Check these against the example environment file, `packages/frontend/.env.example`.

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
