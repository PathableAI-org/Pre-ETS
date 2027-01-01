/**
 * The steps from started telemetry on: start it, judge the other settings, build the runtime. Building contacts no
 * service. A start that fails is sent to the collector when telemetry is on.
 */
import { Brand, ConfigProvider, Effect, Layer, ManagedRuntime, Record, Schema } from "effect"

import type { BrowserTracingSettings } from "../config.js"
import type { EnvironmentRecord } from "./environment.js"

import { annotateOutcome, BrowserTracing } from "../observability.js"
import { RedisService } from "../redis.js"
import { type Telemetry, TelemetryFailedToStart, telemetryLayer } from "../telemetry.js"
import { judgeSystemConfiguration, type ValidTelemetrySettings } from "./configuration.js"
import { StartupFailed } from "./failure.js"
import type { InvalidConfiguration } from "./invalid-configuration.js"
import type { SessionStoreSettings } from "./session-store.js"
import type { TelemetrySettings } from "./telemetry-settings.js"

export type StartupServices = RedisService | Telemetry | BrowserTracing

/** A runtime whose services have not been checked yet. Made only by `buildRuntime`. */
export type StartingRuntime = Brand.Branded<
  {
    /** Disposing it releases everything the build opened, and then telemetry. */
    readonly runtime: ManagedRuntime.ManagedRuntime<StartupServices, never>
  },
  "StartingRuntime"
>

const startingRuntime = Brand.nominal<StartingRuntime>()

/** Telemetry started, or is off. Made only by `startTelemetry`. SPEC-START-008. */
export type StartedTelemetry = Brand.Branded<
  {
    /** Disposing it releases telemetry. A repeated disposal does nothing more. */
    readonly runtime: ManagedRuntime.ManagedRuntime<Telemetry, never>
    readonly settings: ValidTelemetrySettings
  },
  "StartedTelemetry"
>

const startedTelemetry = Brand.nominal<StartedTelemetry>()

/** SPEC-PIPE-001: made only by `validateSystemConfiguration`, and the only thing `buildRuntime` takes. */
export type ValidConfiguration = Brand.Branded<
  {
    readonly browserTracing: BrowserTracingSettings | undefined
    readonly redis: SessionStoreSettings
    readonly telemetry: StartedTelemetry
  },
  "ValidConfiguration"
>

const validConfiguration = Brand.nominal<ValidConfiguration>()

const isTelemetryFailure = Schema.is(TelemetryFailedToStart)

/**
 * What reads `Config` while the services are built finds nothing, so the Effect OpenTelemetry bridge takes no resource
 * attribute from `OTEL_RESOURCE_ATTRIBUTES`. A library that reads `process.env` itself, as the OpenTelemetry Node SDK
 * does, is not affected.
 */
const noEnvironment = ConfigProvider.layer(ConfigProvider.fromEnvRecord({}))

/** Valid telemetry settings with the browser tracing settings beside them. */
const withBrowserTracing = (
  settings: ValidTelemetrySettings,
  browserTracing: BrowserTracingSettings | undefined
): TelemetrySettings => settings.disabled ? settings : { ...settings, browserTracing }

/**
 * Starts telemetry with its valid settings, and contacts nothing unless a part cannot start. A failure or an interruption
 * releases what had started. After success the caller releases it.
 */
export const startTelemetry = Effect.fnUntraced(
  function*(settings: ValidTelemetrySettings): Effect.fn.Return<StartedTelemetry, StartupFailed> {
    // A started runtime has no build error left, so the layer's failure crosses the build as a defect.
    const runtime = ManagedRuntime.make(
      // Browser tracing is not judged yet. `buildRuntime` gives the runtime its settings.
      Layer.orDie(telemetryLayer(withBrowserTracing(settings, undefined))).pipe(Layer.provide(noEnvironment))
    )
    yield* runtime.contextEffect.pipe(
      Effect.onError(() => runtime.disposeEffect),
      Effect.catchDefect((defect) =>
        isTelemetryFailure(defect) ? Effect.fail(new StartupFailed({ reason: defect })) : Effect.die(defect)
      )
    )
    return startedTelemetry({ runtime, settings })
  }
)

/**
 * The settings whose value, as written, the failure's span carries when it is invalid. A setting that holds a credential
 * on its own, such as the session store password or the collector headers, is never one of them.
 */
const sentValues = {
  BROWSER_TRACING_ENABLED: "preets.configuration.browser_tracing_enabled",
  NODE_ENV: "preets.configuration.node_env",
  REDIS_URL: "preets.configuration.redis_url",
  TELEMETRY_EXPORT_TIMING: "preets.configuration.telemetry_export_timing"
} as const

/**
 * Fails with `failure` after recording it through started telemetry.
 *
 * Span `Startup.validateSystemConfiguration`, made only for a failure, which ends as an error. `preets.outcome`:
 * `invalid`. Attributes: `preets.configuration.settings_at_fault`, the names, also on the log record
 * `System configuration is invalid` inside it, and on the span alone the value of each invalid setting in `sentValues`.
 */
const failValidation = (failure: InvalidConfiguration, telemetry: StartedTelemetry, env: EnvironmentRecord) => {
  const names = failure.settings.map(({ setting }) => setting).join(",")
  const values = Record.toEntries(sentValues).flatMap(([name, attribute]) =>
    failure.settings.some(({ problem, setting }) => setting === name && problem === "Invalid")
      ? [[attribute, env[name]] as const]
      : []
  )
  return telemetry.runtime.contextEffect.pipe(
    Effect.flatMap((services) =>
      Effect.logError("System configuration is invalid").pipe(
        Effect.annotateLogs("preets.configuration.settings_at_fault", names),
        Effect.andThen(annotateOutcome("invalid")),
        Effect.andThen(Effect.fail(failure)),
        Effect.withSpan("Startup.validateSystemConfiguration", {
          attributes: { ...Object.fromEntries(values), "preets.configuration.settings_at_fault": names }
        }),
        Effect.provideContext(services)
      )
    )
  )
}

/** Judges every setting but telemetry's, once telemetry has started. A failure leaves telemetry for the caller to release. */
export const validateSystemConfiguration = (
  telemetry: StartedTelemetry,
  env: EnvironmentRecord
): Effect.Effect<ValidConfiguration, InvalidConfiguration> =>
  judgeSystemConfiguration(telemetry.settings, env).pipe(
    Effect.map(({ browserTracing, redis }) => validConfiguration({ browserTracing, redis, telemetry })),
    Effect.catch((failure) => failValidation(failure, telemetry, env))
  )

/** Builds the services over started telemetry. The runtime then owns telemetry, and a build that dies releases it. */
export const buildRuntime = Effect.fnUntraced(
  function*(configuration: ValidConfiguration): Effect.fn.Return<StartingRuntime> {
    const { browserTracing, redis, telemetry } = configuration
    // Telemetry's whole context, so that Effect's tracer and loggers go with its service.
    const held = Layer.effectContext(
      Effect.andThen(Effect.addFinalizer(() => telemetry.runtime.disposeEffect), telemetry.runtime.contextEffect)
    )
    // Redis is built over telemetry, so it is released first. The browser tracing settings replace the
    // `undefined` telemetry started with, and their warning stays out of the export.
    const services = Layer.merge(
      RedisService.layer(redis).pipe(Layer.provideMerge(held)),
      BrowserTracing.layer(withBrowserTracing(telemetry.settings, browserTracing))
    )
    const runtime = ManagedRuntime.make(services.pipe(Layer.provide(noEnvironment)))
    yield* runtime.contextEffect.pipe(
      Effect.onError(() => Effect.andThen(runtime.disposeEffect, telemetry.runtime.disposeEffect))
    )
    return startingRuntime({ runtime })
  }
)
