/** Where the startup telemetry layer tells each OTLP export delegate to send. */
import { describe, expect, it } from "@effect/vitest"
import type * as ExportDelegateModule from "@opentelemetry/otlp-exporter-base/node-http"

import { Effect, Layer } from "effect"
import { vi } from "vitest"

import type { OtelEnabled } from "../../src/config.ts"
import { telemetryLayer } from "../../src/telemetry.ts"

const delegates = vi.hoisted(() => {
  const urls: { componentType: string; url: string }[] = []
  return { urls }
})

// Every signal's exporter is built on this delegate. The stand-in records its URL and sends nothing.
vi.mock("@opentelemetry/otlp-exporter-base/node-http", async (original) => ({
  ...await original<typeof ExportDelegateModule>(),
  createOtlpHttpExportDelegate: (
    ...[configuration, , componentType]: Parameters<typeof ExportDelegateModule.createOtlpHttpExportDelegate>
  ) => {
    delegates.urls.push({ componentType, url: configuration.url })
    return {
      export: (_items: unknown, done: (result: { code: number }) => void) => {
        done({ code: 0 })
      },
      forceFlush: () => Promise.resolve(),
      shutdown: () => Promise.resolve()
    }
  }
}))

const settings = (endpoint: string): OtelEnabled => ({
  browserTracing: undefined,
  disabled: false,
  endpoint: new URL(endpoint),
  exportTiming: "batch",
  headers: {},
  serviceName: "pre-ets-frontend",
  serviceVersion: "UNKNOWN"
})

/** Builds the layer for `endpoint` and answers the distinct URLs given to each signal's delegates. */
const exporterUrls = (endpoint: string) =>
  Effect.gen(function*() {
    delegates.urls.length = 0
    yield* Layer.build(telemetryLayer(settings(endpoint)))
    const of = (componentType: string) =>
      new Set(delegates.urls.filter((entry) => entry.componentType === componentType).map(({ url }) => url))
    return {
      logs: of("otlp_http_log_exporter"),
      metrics: of("otlp_http_metric_exporter"),
      traces: of("otlp_http_span_exporter")
    }
  })

const under = (base: string) => ({
  logs: new Set([`${base}/v1/logs`]),
  metrics: new Set([`${base}/v1/metrics`]),
  traces: new Set([`${base}/v1/traces`])
})

describe("The startup pipeline's OTLP exporters", () => {
  it.live("gives each exporter a URL under an endpoint path with no trailing slash", () =>
    Effect.gen(function*() {
      const urls = yield* exporterUrls("https://collector.example.test/otlp")
      expect(urls).toStrictEqual(under("https://collector.example.test/otlp"))
    }))

  it.live.each([
    { base: "https://collector.example.test/otlp", endpoint: "https://collector.example.test/otlp/" },
    { base: "https://collector.example.test", endpoint: "https://collector.example.test" }
  ])("gives each exporter a URL under the endpoint $endpoint", ({ base, endpoint }) =>
    Effect.gen(function*() {
      const urls = yield* exporterUrls(endpoint)
      expect(urls).toStrictEqual(under(base))
    }))
})
