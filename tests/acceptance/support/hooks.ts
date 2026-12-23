// Cleanup only. A hook never asserts anything about the product.

import { After } from "@cucumber/cucumber"

import type { AcceptanceWorld } from "./world.ts"

After(async function(this: AcceptanceWorld) {
  const failures: unknown[] = []
  for (const cleanup of this.cleanups.reverse()) {
    await cleanup().catch((failure: unknown) => failures.push(failure))
  }
  if (failures.length > 0) {
    throw new AggregateError(failures, "cleanup failed")
  }
})
