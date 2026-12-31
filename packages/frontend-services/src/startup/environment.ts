/** What the pipeline reads: the environment record and the names of the variables in it. */
import type { ConfigProvider } from "effect"

/** A plain environment record, in the shape `ConfigProvider.fromEnvRecord` takes. */
export type EnvironmentRecord = Parameters<typeof ConfigProvider.fromEnvRecord>[0]

/**
 * The variables the validate step reads, in table order, which is the order failures name them. The first five are in
 * the environment variable table's order. `NODE_ENV` is a setting the spec lists too. The others are provisional:
 * variables today's startup reads that the spec does not list.
 */
export const settingNames = [
  "REDIS_URL",
  "REDIS_PASSWORD",
  "OTEL_SDK_DISABLED",
  "OTEL_EXPORTER_OTLP_ENDPOINT",
  "OTEL_EXPORTER_OTLP_HEADERS",
  "BROWSER_TRACING_ENABLED",
  "OTEL_SERVICE_VERSION",
  "TELEMETRY_EXPORT_TIMING",
  "NODE_ENV"
] as const
