import { afterAll, beforeAll, vi } from "vitest"

/**
 * Removes `OTEL_SDK_DISABLED` for the calling test file, and restores it after. CI sets it, and the Node SDK reads it
 * itself, so a test with telemetry-on settings would otherwise start nothing.
 */
export const enableOtelSdk = (): void => {
  beforeAll(() => {
    vi.stubEnv("OTEL_SDK_DISABLED", undefined)
  })
  afterAll(() => {
    vi.unstubAllEnvs()
  })
}
