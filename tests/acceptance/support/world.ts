import { setDefaultTimeout, setWorldConstructor, World } from "@cucumber/cucumber"

import type { StartedProcess } from "./process-driver.ts"
import type { ServiceName } from "./services.ts"

import { startDeadlineMs } from "./workspace-settings.ts"

/** What one scenario has arranged and observed. */
export class AcceptanceWorld extends World {
  /** Run after the scenario, last added first, so the process stops before the services it uses. */
  readonly cleanups: (() => Promise<void>)[] = []
  configurationDirectory?: string | undefined
  readonly serviceAddresses = new Map<ServiceName, string>()
  settings?: Readonly<Record<string, string>> | undefined
  started?: StartedProcess | undefined
}

setWorldConstructor(AcceptanceWorld)

// A first run pulls the service images, and a start may take its whole deadline.
setDefaultTimeout(startDeadlineMs + 300_000)
