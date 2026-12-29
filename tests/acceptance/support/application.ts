// What the workspace knows about the application: the command that starts it and the names and formats of its
// settings. It comes from what an operator is given and from the running process's own output, never from the
// application's source (README.md#where-knowledge-of-the-application-comes-from).

import type { ServiceName } from "./services.ts"

/** The root README's command for serving the production build. */
export const defaultStartCommand = "pnpm start:frontend"

/** The settings that point the application at each service, given the address the service listens at. */
const serviceSettings: Record<ServiceName, (address: string) => Record<string, string>> = {
  collector: (address) => ({ OTEL_EXPORTER_OTLP_ENDPOINT: `http://${address}`, OTEL_SERVICE_NAME: "acceptance" }),
  "session store": (address) => ({ REDIS_URL: `redis://${address}` })
}

export const settingsForService = (name: ServiceName, address: string) => serviceSettings[name](address)

const staticAlias = "springfield"

/** The name the static alias's tenant file has in the configuration directory. */
export const tenantFileName = `${staticAlias}.json`

/** The static alias's valid tenant file, in the directory the root README gives, relative to the repository root. */
export const exampleTenantFile = `fixtures/tenant-config/${tenantFileName}`

/** Static tenant resolution, for the alias that {@link tenantFileName} belongs to. */
export const tenantSettings = (configurationDirectory: string) => ({
  TENANT_CONFIG_DIR: configurationDirectory,
  TENANT_RESOLUTION: "static",
  TENANT_STATIC_ALIAS: staticAlias
})

/** Where the application listens. */
export const listenSettings = (port: number) => ({ PORT: String(port) })
