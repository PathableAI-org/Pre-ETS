/** The first step: judge a plain environment record. */
import { Brand, ConfigProvider, Effect, Result, Schema } from "effect"

import type { EnvironmentRecord } from "./environment.js"
import { collect, InvalidConfiguration, required } from "./invalid-configuration.js"
import { judgeSessionStore, type SessionStoreSettings } from "./session-store.js"
import { judgeTelemetry, type TelemetrySettings } from "./telemetry-settings.js"

/** SPEC-START-011: made only by `validateConfiguration`, and the only thing `buildRuntime` takes. */
export type ValidConfiguration = Brand.Branded<
  { readonly redis: SessionStoreSettings; readonly telemetry: TelemetrySettings },
  "ValidConfiguration"
>

const validConfiguration = Brand.nominal<ValidConfiguration>()

/**
 * SPEC-CONFIG-031: whether the environment is a local development one, which only `development` says. An unset or invalid
 * runtime mode gives the stricter rules of a deployed environment. An invalid one is itself at fault, which only
 * `judgeTelemetry` reports, and only while telemetry is on.
 */
const isLocalDevelopment = (provider: ConfigProvider.ConfigProvider): Effect.Effect<boolean> =>
  Effect.map(required(provider, "NODE_ENV", Schema.Literal("development")), Result.isSuccess)

export const validateConfiguration = Effect.fnUntraced(
  function*(env: EnvironmentRecord): Effect.fn.Return<ValidConfiguration, InvalidConfiguration> {
    // SPEC-CONFIG-023: the provider reads an empty value as unset. One of whitespace alone is not empty.
    const provider = ConfigProvider.fromEnvRecord(env)
    const localDevelopment = yield* isLocalDevelopment(provider)
    const judged = collect({
      redis: yield* judgeSessionStore(provider, localDevelopment),
      telemetry: yield* judgeTelemetry(provider, localDevelopment)
    })
    if (Result.isSuccess(judged)) return validConfiguration(judged.success)
    return yield* new InvalidConfiguration({ settings: judged.failure })
  }
)
