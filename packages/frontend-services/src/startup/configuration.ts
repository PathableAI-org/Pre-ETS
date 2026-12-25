/** The first step: judge a plain environment record. */
import { Array as Arr, Brand, Effect, Option, Redacted, Result, Schema, SchemaGetter, SchemaIssue } from "effect"
import { isIPv4 } from "node:net"

import type { RedisSettings } from "../redis.js"
import type { EnvironmentRecord } from "./environment.js"

import { effectiveExportTiming, type OtelSettings, serviceInstanceId } from "../config.js"
import { EnvironmentSettings } from "./environment.js"
import { InvalidConfiguration, StartupFailed } from "./failure.js"

/** Made only by `validateConfiguration`. */
export type ValidConfiguration = Brand.Branded<
  { readonly redis: RedisSettings; readonly telemetry: OtelSettings },
  "ValidConfiguration"
>

const validConfiguration = Brand.nominal<ValidConfiguration>()

type Problem = InvalidConfiguration["settings"][number]

/** A setting's value, or everything wrong with it. A problem names the setting and never holds what was written. */
type Judged<A> = Result.Result<A, Arr.NonEmptyReadonlyArray<Problem>>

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

/** All the values, or the problems of every one that failed, in the order the record lists them. */
const collect = <const R extends Record<string, Judged<unknown>>>(judged: R) => {
  const problems = Object.values(judged).flatMap((result) => Result.isFailure(result) ? result.failure : [])
  return Arr.isArrayNonEmpty(problems) ? Result.fail(problems) : Result.all(judged)
}

/**
 * The loopback host of docs/spec/startup/system_configuration.md. `isLoopbackHostname` also takes `*.localhost`, which
 * that rule does not.
 */
const isLoopbackHost = (hostname: string): boolean => {
  const host = hostname.toLowerCase()
  return host === "localhost" || host === "[::1]" || (isIPv4(host) && host.startsWith("127."))
}

/** `redis://host[:port]` or `rediss://host[:port]`. The URL parser refuses a port over 65535 and a bad IPv6 address. */
const RedisAddress = Schema.String.check(
  Schema.isPattern(/^rediss?:\/\/(?:\[[0-9a-f:.]+\]|[a-z0-9._-]+)(?::[1-9][0-9]*)?$/i)
).pipe(Schema.decodeTo(Schema.URLFromString))

/** A password is refused where the address would send it unprotected to another machine. */
const redisPassword = (url: URL) =>
  Schema.NonEmptyString.check(
    Schema.makeFilter(() => url.protocol === "rediss:" || isLoopbackHost(url.hostname))
  ).pipe(Schema.decodeTo(Schema.Redacted(Schema.String), {
    decode: SchemaGetter.transform((password) => Redacted.make(password)),
    encode: SchemaGetter.transform((password) => Redacted.value(password))
  }))

const judgeRedis = (env: typeof EnvironmentSettings.Type): Judged<RedisSettings> => {
  const url = required("REDIS_URL", RedisAddress, env.REDIS_URL)
  // The password's rule reads the address, so it waits for a valid one.
  const password = Result.isFailure(url)
    ? Result.succeed(undefined)
    : optional("REDIS_PASSWORD", redisPassword(url.success), env.REDIS_PASSWORD, undefined)
  return collect({ url, password })
}

/** An absolute `http` or `https` URL with a host, without surrounding whitespace, userinfo, query or fragment. */
const CollectorEndpoint = Schema.String.check(Schema.isPattern(/^https?:\/\/[^/\\\s](?:.*\S)?$/is)).pipe(
  Schema.decodeTo(
    Schema.URLFromString.check(
      Schema.makeFilter((url) =>
        url.username === "" && url.password === "" && !url.href.includes("?") && !url.href.includes("#")
      )
    )
  )
)

/** One `name=value` pair, percent-decoded. A pair with no `=` has no name. Malformed percent-encoding throws. */
const headerPair = (pair: string) => {
  const [, name = "", value = ""] = /^([^=]*)=(.*)$/s.exec(pair) ?? []
  return [decodeURIComponent(name), decodeURIComponent(value)] as const
}

/** Headers are refused where the endpoint would send them unprotected to another machine. */
const collectorHeaders = (endpoint: URL) =>
  Schema.String.check(
    Schema.isPattern(/^\S(?:.*\S)?$/s),
    Schema.makeFilter(() => endpoint.protocol === "https:" || isLoopbackHost(endpoint.hostname))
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

const judgeCollector = (env: typeof EnvironmentSettings.Type): Judged<OtelSettings> => {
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
const judgeTelemetry = (env: typeof EnvironmentSettings.Type): Judged<OtelSettings> =>
  Result.flatMap(
    optional("OTEL_SDK_DISABLED", Switch, env.OTEL_SDK_DISABLED, "false" as const),
    (off) => off === "true" ? Result.succeed({ disabled: true }) : judgeCollector(env)
  )

export const validateConfiguration = Effect.fnUntraced(
  function*(env: EnvironmentRecord): Effect.fn.Return<ValidConfiguration, StartupFailed> {
    // Every variable is an optional string, as the record's are, so a decode failure here is a defect.
    const written = yield* Effect.orDie(Schema.decodeUnknownEffect(EnvironmentSettings)(env))
    const judged = collect({ redis: judgeRedis(written), telemetry: judgeTelemetry(written) })
    if (Result.isSuccess(judged)) return validConfiguration(judged.success)
    return yield* new StartupFailed({ reason: new InvalidConfiguration({ settings: judged.failure }) })
  }
)
