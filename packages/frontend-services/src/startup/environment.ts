/** What the pipeline reads: the environment record and the variables in it. */
import type { ConfigProvider } from "effect"
import { Schema } from "effect"

/** A plain environment record, in the shape `ConfigProvider.fromEnvRecord` takes. */
export type EnvironmentRecord = Parameters<typeof ConfigProvider.fromEnvRecord>[0]

const written = Schema.optional(Schema.String)

/**
 * The variables the validate step reads, in table order, which is the order failures name them. The first five are in
 * the environment variable table's order. The rest are provisional: `BROWSER_TRACING_ENABLED` and the other variables
 * today's startup reads for the telemetry settings.
 */
export const EnvironmentSettings = Schema.Struct({
  REDIS_URL: written,
  REDIS_PASSWORD: written,
  OTEL_SDK_DISABLED: written,
  OTEL_EXPORTER_OTLP_ENDPOINT: written,
  OTEL_EXPORTER_OTLP_HEADERS: written,
  BROWSER_TRACING_ENABLED: written,
  OTEL_SERVICE_NAME: written,
  OTEL_SERVICE_VERSION: written,
  TELEMETRY_EXPORT_TIMING: written,
  OTEL_RESOURCE_ATTRIBUTES: written,
  NODE_ENV: written
})
