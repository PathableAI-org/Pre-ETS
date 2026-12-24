/**
 * Marks a test written ahead of its code. The test is expected to fail, on the stub it exercises, so the suite stays
 * green. When the code arrives the marker is removed: replace `planned.effect` with `it.effect` and `planned.live` with
 * `it.live`.
 */
import { it } from "@effect/vitest"

export const planned = {
  effect: it.effect.fails,
  live: it.live.fails
}
