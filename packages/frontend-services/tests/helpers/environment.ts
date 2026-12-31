import { Effect } from "effect"
import { vi } from "vitest"

/** Sets each variable, or unsets it where the value is `undefined`, until the scope closes. */
export const setEnvironment = (variables: Readonly<Record<string, string | undefined>>) =>
  Effect.forEach(
    Object.entries(variables),
    ([variable, value]) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const previous = process.env[variable]
          vi.stubEnv(variable, value)
          return previous
        }),
        (previous) => Effect.sync(() => vi.stubEnv(variable, previous))
      )
  )
