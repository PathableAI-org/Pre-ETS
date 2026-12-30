import { Effect } from "effect"

import { type EnvironmentRecord, start } from "../../src/startup.ts"

/** A whole start, whose runtime is disposed with the test's scope. */
export const started = (env: EnvironmentRecord) => Effect.acquireRelease(start(env), (runtime) => runtime.disposeEffect)
