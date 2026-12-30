import { describe, expect, it } from "@effect/vitest"
import { Effect, Redacted } from "effect"

import { InvalidConfiguration, validateConfiguration } from "../../src/startup.ts"
import {
  type Fault,
  type FaultyEnvironment,
  faultyEnvironmentArb,
  pending,
  type ValidEnvironment,
  validEnvironmentArb
} from "../helpers/configuration.ts"

const byName = (faults: readonly Fault[]) => [...faults].sort((one, other) => one.setting < other.setting ? -1 : 1)

const expectGiven = Effect.fnUntraced(function*({ env, store, telemetry }: ValidEnvironment) {
  const given = yield* validateConfiguration(env)
  expect({
    store: {
      address: given.redis.address,
      password: given.redis.password === undefined ? undefined : Redacted.value(given.redis.password)
    },
    telemetry: given.telemetry.disabled
      ? "off"
      : { endpoint: given.telemetry.endpoint.href, headers: given.telemetry.headers }
  }).toStrictEqual({ store, telemetry })
})

/** The spec gives the faults no order. */
const expectFaults = Effect.fnUntraced(function*({ env, faults }: FaultyEnvironment) {
  const failure = yield* Effect.flip(validateConfiguration(env))
  expect(byName(failure.settings)).toStrictEqual(byName(faults))
  // Nothing beside the settings, so that a field holding a value would not compare equal.
  expect(failure).toStrictEqual(new InvalidConfiguration({ settings: failure.settings }))
})

// A whole environment has many branches, and the default 100 runs miss a mistake that only a rare one shows.
const manyRuns = { arbitrary: { runs: 1000 } }

describe("Validating any configuration", () => {
  it.effect.prop(
    "SPEC-CONFIG-003, SPEC-CONFIG-004, SPEC-TELEMETRY-006, SPEC-TELEMETRY-014: gives what a valid one sets",
    [validEnvironmentArb],
    ([valid]) => expectGiven(valid),
    manyRuns
  )

  it.effect.prop(
    "SPEC-CONFIG-004: names every setting at fault and no other",
    [faultyEnvironmentArb],
    ([faulty]) => expectFaults(faulty),
    manyRuns
  )

  // Each of these waits for the pipeline to follow the spec. Remove only the mark once it does.
  describe("where the pipeline does not follow the spec yet", () => {
    it.effect.prop(
      "SPEC-CONFIG-004: names an invalid runtime mode with telemetry off",
      [pending.modeWithTelemetryOff],
      ([faulty]) => expectFaults(faulty),
      { fails: true }
    )

    it.effect.prop(
      "SPEC-CONFIG-023: gives the same with a setting empty as with it unset",
      [pending.emptyInValid],
      ([valid]) => expectGiven(valid),
      { fails: true }
    )

    it.effect.prop(
      "SPEC-CONFIG-023: names the same faults with a setting empty as with it unset",
      [pending.emptyInFaulty],
      ([faulty]) => expectFaults(faulty),
      { fails: true }
    )

    it.effect.prop(
      "SPEC-TELEMETRY-016: names headers that hold a character no header can carry",
      [pending.headerCharacters],
      ([faulty]) => expectFaults(faulty),
      { fails: true }
    )

    it.effect.prop(
      "SPEC-CONFIG-027: names an unprotected session store address, with a password or without one",
      [pending.unprotectedStore],
      ([faulty]) => expectFaults(faulty),
      { fails: true }
    )
  })
})
