/** The telemetry and browser tracing settings: their codecs, and how they are judged. */
import { type ConfigProvider, Effect, Option, Result, Schema, SchemaGetter } from "effect"

import { type AppEnv, effectiveExportTiming, type ExportTiming, HeaderPairs } from "../config.js"
import { hostFromUrl, isLoopbackHost } from "./host.js"
import { collect, type Judged, optional, required } from "./invalid-configuration.js"

/**
 * What the layers of telemetry and of browser tracing take: off, or on with where and how the server sends it.
 * `browserTracing` is `undefined` when browser tracing is off, and while telemetry starts.
 */
export type TelemetrySettings =
  | { readonly disabled: true }
  | {
    readonly browserTracing: {
      readonly endpoint: URL
      readonly exportTiming: ExportTiming
      readonly serviceName: string
      readonly serviceVersion: string
    } | undefined
    readonly disabled: false
    readonly endpoint: URL
    readonly exportTiming: ExportTiming
    readonly headers: Readonly<Record<string, string>>
    readonly serviceName: string
    readonly serviceVersion: string
  }

/**
 * What telemetry's own validation gives. It holds no browser tracing settings, which are judged only once telemetry has
 * started.
 */
export type ServerTelemetrySettings =
  | Extract<TelemetrySettings, { readonly disabled: true }>
  | Omit<Extract<TelemetrySettings, { readonly disabled: false }>, "browserTracing">

/** SPEC-TELEMETRY-019: fixed here, so no variable changes it. */
const serviceName = "pre-ets-frontend"

/**
 * An `http` or `https` URL with no user name, password, query or fragment. An empty `?` or `#` counts as none, and the
 * URL given has neither, since signal paths are appended to it.
 */
const CollectorEndpoint = Schema.URLFromString.check(
  Schema.makeFilter((url) =>
    (url.protocol === "http:" || url.protocol === "https:") &&
    [url.username, url.password, url.search, url.hash].every((part) => part === "")
  )
).pipe(Schema.decodeTo(Schema.URL, {
  decode: SchemaGetter.transform((url) => {
    const given = new URL(url.href)
    given.search = ""
    given.hash = ""
    return given
  }),
  encode: SchemaGetter.transform((url) => url)
}))

/**
 * SPEC-CONFIG-028, SPEC-CONFIG-030: in a deployed environment, headers are refused where the endpoint would send them
 * unprotected to another machine.
 */
const collectorHeaders = (endpoint: URL, localDevelopment: boolean) =>
  Schema.String.check(
    Schema.makeFilter(() => localDevelopment || endpoint.protocol === "https:" || isLoopbackHost(hostFromUrl(endpoint)))
  ).pipe(
    Schema.decodeTo(HeaderPairs),
    Schema.decodeTo(Schema.Array(Schema.Tuple([Schema.NonEmptyString, Schema.String])))
  )

const Switch = Schema.Literals(["true", "false"])

const Timing = Schema.Literals(["immediate", "batch"])

const judgeCollector = Effect.fnUntraced(function*(
  provider: ConfigProvider.ConfigProvider,
  localDevelopment: boolean,
  mode: AppEnv | undefined
): Effect.fn.Return<Judged<ServerTelemetrySettings>> {
  const endpoint = yield* required(provider, "OTEL_EXPORTER_OTLP_ENDPOINT", CollectorEndpoint)
  const judged = collect({
    endpoint,
    // The headers' rule reads the endpoint, so they wait for a valid one.
    headers: Result.isFailure(endpoint)
      ? Result.succeed([])
      : yield* optional(
        provider,
        "OTEL_EXPORTER_OTLP_HEADERS",
        collectorHeaders(endpoint.success, localDevelopment),
        []
      ),
    serviceVersion: yield* optional(provider, "OTEL_SERVICE_VERSION", Schema.String, "UNKNOWN")
  })
  // Only `judgeBrowserTracing` names an invalid timing. Here it counts as unset.
  const timing = Result.getOrElse(
    yield* optional(provider, "TELEMETRY_EXPORT_TIMING", Timing, undefined),
    () => undefined
  )
  return Result.map(judged, (settings) => ({
    disabled: false as const,
    endpoint: settings.endpoint,
    exportTiming: effectiveExportTiming({
      // An unset mode picks the timing of `development`, though its rules are a deployed environment's.
      env: mode ?? "development",
      exportTiming: Option.fromUndefinedOr(timing)
    }),
    headers: Object.fromEntries(settings.headers),
    serviceName,
    serviceVersion: settings.serviceVersion
  }))
})

/** With telemetry off no collector setting is read, whatever it holds. */
export const judgeTelemetry = Effect.fnUntraced(function*(
  provider: ConfigProvider.ConfigProvider,
  localDevelopment: boolean,
  mode: AppEnv | undefined
): Effect.fn.Return<Judged<ServerTelemetrySettings>> {
  const off = yield* optional(provider, "OTEL_SDK_DISABLED", Switch, "false" as const)
  if (Result.isFailure(off)) return Result.fail(off.failure)
  return off.success === "true"
    ? Result.succeed({ disabled: true })
    : yield* judgeCollector(provider, localDevelopment, mode)
})

/**
 * The browser tracing settings beside telemetry's valid ones, `undefined` when it is off. With telemetry off, neither of
 * the settings it judges is read.
 */
export const judgeBrowserTracing = Effect.fnUntraced(function*(
  provider: ConfigProvider.ConfigProvider,
  telemetry: ServerTelemetrySettings
) {
  if (telemetry.disabled) return { browserTracing: Result.succeed(undefined), exportTiming: Result.succeed(undefined) }
  const { endpoint, exportTiming, serviceName, serviceVersion } = telemetry
  const enabled = yield* optional(provider, "BROWSER_TRACING_ENABLED", Switch, "false" as const)
  return {
    browserTracing: Result.map(
      enabled,
      (value) => value === "true" ? { endpoint, exportTiming, serviceName, serviceVersion } : undefined
    ),
    // Judged for its fault alone: `telemetry` already holds the effective timing.
    exportTiming: yield* optional(provider, "TELEMETRY_EXPORT_TIMING", Timing, undefined)
  }
})
