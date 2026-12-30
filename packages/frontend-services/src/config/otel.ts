import { Config, Option, Schema, SchemaIssue } from "effect"

import { CollectorHeaders } from "./collector-headers.js"

/** What a protected document may tell the browser. It never carries collector headers. */
export interface BrowserTracingSettings {
  /** The OTLP base URL the server exports to; the browser builds its `v1/traces` URL from it. */
  readonly endpoint: URL
  /** The server's effective export timing; the page has no other source for it. */
  readonly exportTiming: ExportTiming
  /** `service.instance.id` from `OTEL_RESOURCE_ATTRIBUTES`, when present. */
  readonly serviceInstanceId?: string | undefined
  readonly serviceName: string
  readonly serviceVersion: string
}

/**
 * When finished trace records and emitted log records leave the process. `batch` sends them in groups; `immediate`
 * sends each in its own request as it finishes, for local feedback.
 */
export type ExportTiming = "batch" | "immediate"

export interface OtelDisabled {
  readonly disabled: true
}

export interface OtelEnabled {
  /** Present only when `BROWSER_TRACING_ENABLED` decodes to true. */
  readonly browserTracing: BrowserTracingSettings | undefined
  readonly disabled: false
  readonly endpoint: URL
  /** `TELEMETRY_EXPORT_TIMING`, or the default for the process's `NODE_ENV`. */
  readonly exportTiming: ExportTiming
  readonly headers: Readonly<Record<string, string>>
  readonly serviceName: string
  readonly serviceVersion: string
}

export type OtelSettings = OtelDisabled | OtelEnabled

const serviceName = Config.NonEmptyString("OTEL_SERVICE_NAME")
const serviceVersion = Config.NonEmptyString("OTEL_SERVICE_VERSION")
/** Exactly `immediate` or `batch`; any other spelling fails startup. An empty value counts as absent. */
const exportTiming = Config.option(Config.Literals(["immediate", "batch"], "TELEMETRY_EXPORT_TIMING"))

/** Decodes a setting so that no error shows the value it was given. */
export type WithoutEcho = <A>(name: string, codec: Schema.Codec<A, string>) => Config.Config<A>

/** Exactly `true` or `false`; any other spelling fails startup. An empty value counts as absent. */
const disabled = Config.Literals(["true", "false"], "OTEL_SDK_DISABLED").pipe(
  Config.map((written) => written === "true"),
  Config.withDefault(false)
)

const rawConfig = (
  withoutEcho: WithoutEcho,
  env: Config.Config<"development" | "production" | "test">
) =>
  Config.all({
    /** Off by default: browser tracing runs on client devices, and a deployment may turn it on. */
    browserTracing: Config.withDefault(Config.Boolean("BROWSER_TRACING_ENABLED"), false),
    disabled,
    endpoint: Config.option(withoutEcho("OTEL_EXPORTER_OTLP_ENDPOINT", Schema.URLFromString)),
    env,
    exportTiming,
    /** Owned by the Node SDK, which reads it again; only `service.instance.id` is taken here. */
    resourceAttributes: Config.withDefault(Config.String("OTEL_RESOURCE_ATTRIBUTES"), ""),
    serviceName: Config.option(serviceName),
    serviceVersion: Config.withDefault(serviceVersion, "UNKNOWN")
  })

type RawConfig = Config.Success<ReturnType<typeof rawConfig>>

const invalid = (message: string) => Config.fail(new Schema.SchemaError(new SchemaIssue.InvalidValue({ message })))

const maxAttributeLength = 255

/** One `key=value` entry, read as the Node SDK reads it. A malformed entry answers `undefined`. */
const resourceAttribute = (entry: string): readonly [string, string] | undefined => {
  const pair = /^([^=]*)=([^=]*)$/.exec(entry)
  if (pair === null) return undefined
  try {
    const key = decodeURIComponent((pair[1] ?? "").trim())
    const value = decodeURIComponent((pair[2] ?? "").trim())
    return key === "" || key.length > maxAttributeLength || value.length > maxAttributeLength
      ? undefined
      : [key, value]
  } catch {
    return undefined
  }
}

/**
 * `service.instance.id` from an `OTEL_RESOURCE_ATTRIBUTES` list. Like the Node SDK, a list with any malformed entry
 * contributes nothing, so the browser never carries a run identifier the server's own spans lack. `pnpm test:telemetry`
 * reads entries the same way (scripts/test-run.ts); change both when the SDK's detector changes.
 */
export const serviceInstanceId = (list: string): string | undefined => {
  const entries = list.split(",").filter((entry) => entry.trim() !== "").map(resourceAttribute)
  if (entries.includes(undefined)) return undefined
  return entries.filter((entry) => entry?.[0] === "service.instance.id").at(-1)?.[1]
}

/** Only scheme, host, port, and path may reach the page: no userinfo, query, or fragment (research D15). */
const renderable = (url: URL): boolean =>
  (url.protocol === "http:" || url.protocol === "https:") && url.username === "" && url.password === "" &&
  !url.href.includes("?") && !url.href.includes("#")

const parseBrowserTracing = (
  config: RawConfig,
  server: Pick<BrowserTracingSettings, "endpoint" | "exportTiming" | "serviceName">
): Config.Config<BrowserTracingSettings | undefined> => {
  if (!config.browserTracing) return Config.succeed(undefined)
  if (!renderable(server.endpoint)) {
    return invalid(
      "BROWSER_TRACING_ENABLED requires an OTEL_EXPORTER_OTLP_ENDPOINT without credentials, query, or fragment"
    )
  }
  return Config.succeed({
    ...server,
    serviceInstanceId: serviceInstanceId(config.resourceAttributes),
    serviceVersion: config.serviceVersion
  })
}

/** The supplied timing; otherwise a production process batches and development and test export immediately. */
export const effectiveExportTiming = (config: {
  readonly env: "development" | "production" | "test"
  readonly exportTiming: Option.Option<ExportTiming>
}): ExportTiming => Option.getOrElse(config.exportTiming, () => config.env === "production" ? "batch" : "immediate")

const parseRawConfig = (config: RawConfig, withoutEcho: WithoutEcho): Config.Config<OtelSettings> => {
  if (config.disabled) {
    return Config.succeed({ disabled: true } as const)
  }

  if (Option.isNone(config.endpoint)) {
    return invalid("OTEL_EXPORTER_OTLP_ENDPOINT must be provided when otel is not disabled")
  }

  if (Option.isNone(config.serviceName)) {
    return invalid("OTEL_SERVICE_NAME must be provided when otel is not disabled")
  }

  const server = {
    endpoint: config.endpoint.value,
    exportTiming: effectiveExportTiming(config),
    serviceName: config.serviceName.value
  }
  return Config.all({
    browserTracing: parseBrowserTracing(config, server),
    // Read only here, so that no header fails a startup that has telemetry off or no endpoint.
    headers: withoutEcho("OTEL_EXPORTER_OTLP_HEADERS", CollectorHeaders).pipe(Config.withDefault([]))
  }).pipe(
    Config.map(({ browserTracing, headers }) => ({
      ...server,
      browserTracing,
      disabled: false as const,
      headers: Object.fromEntries(headers),
      serviceVersion: config.serviceVersion
    }))
  )
}

/**
 * Browser tracing is effective only when OTEL is enabled and the switch decodes to true. `env` is the process's
 * decoded `NODE_ENV`, which sets the default export timing.
 */
export const otelConfig = (
  withoutEcho: WithoutEcho,
  env: Config.Config<"development" | "production" | "test">
): Config.Config<OtelSettings> =>
  rawConfig(withoutEcho, env).pipe(Config.flatMap((config) => parseRawConfig(config, withoutEcho)))
