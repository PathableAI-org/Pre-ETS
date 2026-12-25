/** The telemetry settings: the codecs of the collector's, and how each is read from the environment record. */
import { Effect, Option, Result, Schema, SchemaGetter, SchemaIssue } from "effect"

import type { EnvironmentSettings } from "./environment.js"

import { effectiveExportTiming, type ExportTiming, serviceInstanceId } from "../config.js"
import { hostFromUrl, isLoopbackHost } from "./host.js"
import { collect, type Judged, type Problem } from "./invalid-configuration.js"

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

const judge = <A>(setting: Problem["setting"], schema: Schema.Codec<A, string>, written: string): Judged<A> =>
  Result.mapError(Schema.decodeUnknownResult(schema)(written), () => [{ problem: "Invalid" as const, setting }])

const required = <A>(
  setting: Problem["setting"],
  schema: Schema.Codec<A, string>,
  written: string | undefined
): Judged<A> => written === undefined ? Result.fail([{ problem: "Missing", setting }]) : judge(setting, schema, written)

const optional = <A, B>(
  setting: Problem["setting"],
  schema: Schema.Codec<A, string>,
  written: string | undefined,
  fallback: B
): Judged<A | B> => written === undefined ? Result.succeed(fallback) : judge(setting, schema, written)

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

/** One `name=value` pair, percent-decoded. A pair with no `=` has no name. Malformed percent-encoding throws. */
const headerPair = (pair: string) => {
  const [, name = "", value = ""] = /^([^=]*)=(.*)$/s.exec(pair) ?? []
  return [decodeURIComponent(name), decodeURIComponent(value)] as const
}

/** Headers are refused where the endpoint would send them unprotected to another machine. */
const collectorHeaders = (endpoint: URL) =>
  Schema.String.check(
    Schema.isPattern(/^\S(?:.*\S)?$/s),
    Schema.makeFilter(() => endpoint.protocol === "https:" || isLoopbackHost(hostFromUrl(endpoint)))
  ).pipe(
    Schema.decodeTo(Schema.Array(Schema.Tuple([Schema.NonEmptyString, Schema.String])), {
      decode: SchemaGetter.transformEffect((written) =>
        Effect.try({
          catch: () => new SchemaIssue.InvalidValue({ message: "Malformed percent-encoding" }),
          try: () => written.split(",").map(headerPair)
        })
      ),
      encode: SchemaGetter.forbidden(() => "Collector headers are only decoded")
    })
  )

const Switch = Schema.Literals(["true", "false"])

const judgeCollector = (env: typeof EnvironmentSettings.Type): Judged<TelemetrySettings> => {
  const endpoint = required("OTEL_EXPORTER_OTLP_ENDPOINT", CollectorEndpoint, env.OTEL_EXPORTER_OTLP_ENDPOINT)
  const judged = collect({
    endpoint,
    // The headers' rule reads the endpoint, so they wait for a valid one.
    headers: Result.isFailure(endpoint)
      ? Result.succeed([])
      : optional(
        "OTEL_EXPORTER_OTLP_HEADERS",
        collectorHeaders(endpoint.success),
        env.OTEL_EXPORTER_OTLP_HEADERS,
        []
      ),
    browserTracing: optional("BROWSER_TRACING_ENABLED", Switch, env.BROWSER_TRACING_ENABLED, "false" as const),
    serviceName: required("OTEL_SERVICE_NAME", Schema.NonEmptyString, env.OTEL_SERVICE_NAME),
    serviceVersion: optional("OTEL_SERVICE_VERSION", Schema.NonEmptyString, env.OTEL_SERVICE_VERSION, "UNKNOWN"),
    exportTiming: optional(
      "TELEMETRY_EXPORT_TIMING",
      Schema.Literals(["immediate", "batch"]),
      env.TELEMETRY_EXPORT_TIMING,
      undefined
    ),
    resourceAttributes: optional(
      "OTEL_RESOURCE_ATTRIBUTES",
      Schema.NonEmptyString,
      env.OTEL_RESOURCE_ATTRIBUTES,
      ""
    ),
    nodeEnv: optional(
      "NODE_ENV",
      Schema.Literals(["development", "production", "test"]),
      env.NODE_ENV,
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
}

/** With telemetry off no collector setting is read, whatever it holds. */
export const judgeTelemetry = (env: typeof EnvironmentSettings.Type): Judged<TelemetrySettings> =>
  Result.flatMap(
    optional("OTEL_SDK_DISABLED", Switch, env.OTEL_SDK_DISABLED, "false" as const),
    (off) => off === "true" ? Result.succeed({ disabled: true }) : judgeCollector(env)
  )
