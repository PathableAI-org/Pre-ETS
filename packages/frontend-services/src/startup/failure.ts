/** Why a start failed. No field can hold a setting's value, an address, a header or a reply. */
import { Schema, Struct } from "effect"

import { FailureReason } from "../health-check.js"
import { redisServiceName } from "../redis.js"
import { collectorServiceName, TelemetryFailedToStart } from "../telemetry.js"
import { EnvironmentSettings } from "./environment.js"

const SettingName = Schema.Literals(Struct.keys(EnvironmentSettings.fields))

export class InvalidConfiguration extends Schema.TaggedError<InvalidConfiguration>()("InvalidConfiguration", {
  settings: Schema.NonEmptyArray(Schema.Struct({
    problem: Schema.Literals(["Missing", "Invalid"]),
    setting: SettingName
  }))
}) {}

/** Every service a check can name. A new service adds its name here before it can be listed. */
const ServiceName = Schema.Literals([redisServiceName, collectorServiceName])

export type ServiceName = typeof ServiceName.Type

export class ServicesDidNotAnswer extends Schema.TaggedError<ServicesDidNotAnswer>()("ServicesDidNotAnswer", {
  services: Schema.NonEmptyArray(Schema.Struct({
    reason: FailureReason,
    service: ServiceName
  }))
}) {}

export class StartupFailed extends Schema.TaggedError<StartupFailed>()("StartupFailed", {
  reason: Schema.Union([InvalidConfiguration, TelemetryFailedToStart, ServicesDidNotAnswer])
}) {}
