/** The second step: build the runtime, contacting no service. */
import { Brand, ConfigProvider, Effect, Layer, ManagedRuntime, Schema } from "effect"

import type { BrowserTracing } from "../observability.js"
import type { ValidConfiguration } from "./configuration.js"

import { RedisService } from "../redis.js"
import { type Telemetry, TelemetryFailedToStart, telemetryLayer } from "../telemetry.js"
import { StartupFailed } from "./failure.js"

export type StartupServices = RedisService | Telemetry | BrowserTracing

/** A runtime whose services have not been checked yet. Made only by `buildRuntime`. */
export type StartingRuntime = Brand.Branded<
  {
    /** Disposing it releases everything the build opened. */
    readonly runtime: ManagedRuntime.ManagedRuntime<StartupServices, never>
  },
  "StartingRuntime"
>

const startingRuntime = Brand.nominal<StartingRuntime>()

const isTelemetryFailure = Schema.is(TelemetryFailedToStart)

/**
 * The runtime takes its settings from the valid configuration alone, never from the process environment. A library that
 * reads `Config` while a service is built, as the Effect OpenTelemetry bridge does for resource attributes, finds
 * nothing.
 */
const noEnvironment = ConfigProvider.layer(ConfigProvider.fromEnvRecord({}))

export const buildRuntime = Effect.fnUntraced(
  function*(configuration: ValidConfiguration): Effect.fn.Return<StartingRuntime, StartupFailed> {
    // A started runtime has no build error left, so the layer's failure crosses the build as a defect.
    const services = Layer.merge(telemetryLayer(configuration.telemetry), RedisService.layer(configuration.redis))
    const runtime = ManagedRuntime.make(Layer.orDie(services).pipe(Layer.provide(noEnvironment)))
    yield* runtime.contextEffect.pipe(
      Effect.onError(() => runtime.disposeEffect),
      Effect.catchDefect((defect) =>
        isTelemetryFailure(defect) ? Effect.fail(new StartupFailed({ reason: defect })) : Effect.die(defect)
      )
    )
    return startingRuntime({ runtime })
  }
)
