/** The telemetry settings: the codecs of the collector's, and how they are judged together. */
import { type ConfigProvider, Effect, Option, Result, Schema, SchemaGetter } from "effect"

import { effectiveExportTiming, type ExportTiming, HeaderPairs, serviceInstanceId } from "../config.js"
import { hostFromUrl, isLoopbackHost } from "./host.js"
import { collect, type Judged, optional, required } from "./invalid-configuration.js"

/**
 * What valid configuration gives for telemetry: off, or on with where and how the server sends it. `browserTracing` is
 * `undefined` when browser tracing is off.
 */
export type TelemetrySettings =
  | { readonly disabled: true }
  | {
    readonly browserTracing: {
      readonly endpoint: URL
      readonly exportTiming: ExportTiming
      readonly serviceInstanceId: string | undefined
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

const judgeCollector = Effect.fnUntraced(function*(
  provider: ConfigProvider.ConfigProvider,
  localDevelopment: boolean
): Effect.fn.Return<Judged<TelemetrySettings>> {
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
    browserTracing: yield* optional(provider, "BROWSER_TRACING_ENABLED", Switch, "false" as const),
    serviceName: yield* required(provider, "OTEL_SERVICE_NAME", Schema.String),
    serviceVersion: yield* optional(provider, "OTEL_SERVICE_VERSION", Schema.String, "UNKNOWN"),
    exportTiming: yield* optional(
      provider,
      "TELEMETRY_EXPORT_TIMING",
      Schema.Literals(["immediate", "batch"]),
      undefined
    ),
    resourceAttributes: yield* optional(provider, "OTEL_RESOURCE_ATTRIBUTES", Schema.String, ""),
    // The fallback only picks the default export timing. SPEC-CONFIG-031: an unset mode is never local development.
    nodeEnv: yield* optional(
      provider,
      "NODE_ENV",
      Schema.Literals(["development", "production", "test"]),
      "development" as const
    )
  })
  return Result.map(judged, (settings) => {
    const server = {
      endpoint: settings.endpoint,
      exportTiming: effectiveExportTiming({
        env: settings.nodeEnv,
        exportTiming: Option.fromUndefinedOr(settings.exportTiming)
      }),
      serviceName: settings.serviceName
    }
    return {
      ...server,
      browserTracing: settings.browserTracing === "true"
        ? {
          ...server,
          serviceInstanceId: serviceInstanceId(settings.resourceAttributes),
          serviceVersion: settings.serviceVersion
        }
        : undefined,
      disabled: false as const,
      headers: Object.fromEntries(settings.headers),
      serviceVersion: settings.serviceVersion
    }
  })
})

/** With telemetry off no collector setting is read, whatever it holds. */
export const judgeTelemetry = Effect.fnUntraced(function*(
  provider: ConfigProvider.ConfigProvider,
  localDevelopment: boolean
): Effect.fn.Return<Judged<TelemetrySettings>> {
  const off = yield* optional(provider, "OTEL_SDK_DISABLED", Switch, "false" as const)
  if (Result.isFailure(off)) return Result.fail(off.failure)
  return off.success === "true" ? Result.succeed({ disabled: true }) : yield* judgeCollector(provider, localDevelopment)
})
