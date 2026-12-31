/**
 * The service name, and what the environment's variables add to telemetry: a whole start sends each signal, and the
 * collector's requests are read back.
 */
import { describe, expect, it } from "@effect/vitest"
import { logs, metrics, trace } from "@opentelemetry/api"
import { Config, Context, Effect, Metric } from "effect"
import { vi } from "vitest"

import { BrowserTracing } from "../../src/observability.ts"
import { setEnvironment } from "../helpers/environment.ts"
import { fakeCollector, fakeRedis } from "../helpers/local-servers.ts"
import { enableOtelSdk } from "../helpers/otel-sdk-enabled.ts"
import { resourceAttributeValues } from "../helpers/otlp.ts"
import { started } from "../helpers/startup.ts"

enableOtelSdk()

/**
 * Effect's default ConfigProvider copies `process.env` once, at its first read in the process, and the Effect bridge
 * reads that copy. So the process is launched with values that must not reach telemetry, set before the imports so that
 * no read can come first. Every test of the file sends beside them, whatever it sets afterwards.
 */
const launched = vi.hoisted(() => {
  const variables = {
    OTEL_RESOURCE_ATTRIBUTES: [
      "service.name=hostile-attribute-service",
      "service.version=hostile-version",
      "service.instance.id=hostile-instance",
      "team=hostile-team"
    ].join(","),
    OTEL_SERVICE_NAME: "hostile-service"
  }
  for (const [variable, value] of Object.entries(variables)) vi.stubEnv(variable, value)
  return variables
})

/** Above the health check time limit, so that a check that retries until its limit still finishes. */
const timeout = 20_000

const markers = {
  "/v1/logs": ["marker-global-log", "marker-effect-log"],
  "/v1/metrics": ["marker_global_metric", "marker_effect_metric"],
  "/v1/traces": ["marker-global-span", "marker-effect-span"]
}

/** One span, one log record and one metric through the OpenTelemetry globals, and one of each through Effect. */
const emitEachSignal = Effect.sync(() => {
  trace.getTracer("synthetic").startSpan("marker-global-span").end()
  logs.getLogger("synthetic").emit({ body: "marker-global-log" })
  metrics.getMeter("synthetic").createCounter("marker_global_metric").add(1)
}).pipe(
  Effect.andThen(Effect.log("marker-effect-log")),
  Effect.andThen(Metric.update(Metric.counter("marker_effect_metric"), 1)),
  Effect.withSpan("marker-effect-span")
)

interface Variables {
  readonly OTEL_RESOURCE_ATTRIBUTES?: string | undefined
  readonly OTEL_SERVICE_NAME?: string | undefined
}

/**
 * Starts with these variables and browser tracing on, sends every signal and disposes the runtime. It answers what the
 * collector got, once every marker is found on its signal's path, and the settings the browser would be given.
 */
const sentBy = Effect.fnUntraced(function*(variables: Variables) {
  const set = {
    OTEL_RESOURCE_ATTRIBUTES: variables.OTEL_RESOURCE_ATTRIBUTES,
    OTEL_SERVICE_NAME: variables.OTEL_SERVICE_NAME
  }
  // Read before `process.env` changes: should nothing have read it yet, this read takes the copy.
  expect({
    OTEL_RESOURCE_ATTRIBUTES: yield* Config.String("OTEL_RESOURCE_ATTRIBUTES").pipe(Config.withDefault("unread")),
    OTEL_SERVICE_NAME: yield* Config.String("OTEL_SERVICE_NAME").pipe(Config.withDefault("unread"))
  }).toStrictEqual(launched)
  // The Node SDK reads `process.env` as it is now, and the pipeline reads the record.
  yield* setEnvironment(set)
  const redis = yield* fakeRedis()
  const collector = yield* fakeCollector()
  const runtime = yield* started({
    ...set,
    BROWSER_TRACING_ENABLED: "true",
    OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.href,
    REDIS_URL: redis.url.href
  })
  const context = yield* runtime.contextEffect
  yield* emitEachSignal.pipe(Effect.provide(context))
  yield* runtime.disposeEffect
  const arrived = Object.fromEntries(
    Object.entries(markers).map(([path, names]) => [
      path,
      names.filter((name) => collector.requests.some((request) => request.path === path && request.body.includes(name)))
    ])
  )
  expect(arrived).toStrictEqual(markers)
  return { browser: Context.get(context, BrowserTracing).settings, requests: collector.requests }
})

const environments: readonly (readonly [string, Variables])[] = [
  ["neither variable set", {}],
  ["OTEL_SERVICE_NAME empty", { OTEL_SERVICE_NAME: "" }],
  ["OTEL_SERVICE_NAME naming another service", { OTEL_SERVICE_NAME: "another-service" }],
  [
    "OTEL_RESOURCE_ATTRIBUTES naming another service",
    { OTEL_RESOURCE_ATTRIBUTES: "service.name=another-service" }
  ],
  ["OTEL_RESOURCE_ATTRIBUTES that is no list", { OTEL_RESOURCE_ATTRIBUTES: "%%%" }]
]

describe("The telemetry a container sends", () => {
  // Waits for a pipeline that gives the service name itself. Remove only the mark once it does.
  for (const [environment, variables] of environments) {
    it.live.fails(
      `SPEC-START-025, SPEC-TELEMETRY-019: completes and carries the service name pre-ets-frontend with ${environment}`,
      () =>
        Effect.gen(function*() {
          const { requests } = yield* sentBy(variables)
          const names = requests.map(({ body }) => resourceAttributeValues(body, "service.name"))
          expect(names.filter((found) => found.length === 0)).toStrictEqual([])
          expect(new Set(names.flat())).toStrictEqual(new Set(["pre-ets-frontend"]))
        }),
      timeout
    )
  }

  // Waits for telemetry that takes no attribute from OTEL_RESOURCE_ATTRIBUTES. Remove only the mark once it does.
  it.live.fails(
    "carries no attribute that OTEL_RESOURCE_ATTRIBUTES names",
    () =>
      Effect.gen(function*() {
        const { browser, requests } = yield* sentBy({
          OTEL_RESOURCE_ATTRIBUTES:
            "service.version=synthetic-version,service.instance.id=synthetic-instance,team=synthetic-team",
          OTEL_SERVICE_NAME: "pre-ets-frontend"
        })
        const values = [
          "synthetic-version",
          "synthetic-instance",
          "synthetic-team",
          "hostile-attribute-service",
          "hostile-version",
          "hostile-instance",
          "hostile-team",
          "hostile-service"
        ]
        expect(values.filter((value) => requests.some(({ body }) => body.includes(value)))).toStrictEqual([])
        expect(browser).toBeDefined()
        expect(values.filter((value) => JSON.stringify(browser).includes(value))).toStrictEqual([])
      }),
    timeout
  )
})
