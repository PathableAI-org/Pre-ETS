// The external services a scenario may name, each started for one scenario with Testcontainers.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { GenericContainer, Wait } from "testcontainers"

import { prepareTestcontainers } from "./testcontainers-environment.ts"
import { repositoryRoot } from "./workspace-settings.ts"

interface ServiceDefinition {
  /** The `compose.yaml` service whose pinned image plays this role. */
  readonly composeService: string
  readonly port: number
  /** How to tell that the container is ready. */
  readonly ready: ReturnType<typeof Wait.forLogMessage>
}

const definitions = {
  collector: {
    composeService: "otel-lgtm",
    port: 4318,
    ready: Wait.forLogMessage("The OpenTelemetry collector and the Grafana LGTM stack are up and running")
  },
  "session store": {
    composeService: "redis",
    port: 6379,
    ready: Wait.forLogMessage("Ready to accept connections")
  }
} satisfies Record<string, ServiceDefinition>

export type ServiceName = keyof typeof definitions

export const serviceNames = Object.keys(definitions) as ServiceName[]

/** Reads the image from `compose.yaml`, so the repository pins each image once. */
const composeImage = (service: string) => {
  const compose = readFileSync(join(repositoryRoot, "compose.yaml"), "utf8")
  const image = new RegExp(`^  ${service}:\\n(?:(?: {4}.*)?\\n)*? {4}image: (\\S+)`, "m").exec(compose)?.[1]
  if (image === undefined) {
    throw new Error(`compose.yaml pins no image for ${service}`)
  }
  return image
}

export const startService = async (name: ServiceName) => {
  prepareTestcontainers()
  const { composeService, port, ready } = definitions[name]
  const container = await new GenericContainer(composeImage(composeService))
    .withExposedPorts(port)
    .withWaitStrategy(ready)
    .start()
  return {
    address: `${container.getHost()}:${String(container.getMappedPort(port))}`,
    stop: async () => {
      await container.stop()
    }
  }
}
