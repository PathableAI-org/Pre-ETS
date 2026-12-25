/** What is wrong with a configuration. No field can hold a setting's value. */
import { Array as Arr, Result, Schema, Struct } from "effect"

import { EnvironmentSettings } from "./environment.js"

const SettingName = Schema.Literals(Struct.keys(EnvironmentSettings.fields))

export class InvalidConfiguration extends Schema.TaggedError<InvalidConfiguration>()("InvalidConfiguration", {
  settings: Schema.NonEmptyArray(Schema.Struct({
    problem: Schema.Literals(["Missing", "Invalid"]),
    setting: SettingName
  }))
}) {}

/** One setting that is wrong: its name, and whether it is missing or its value is invalid. */
export type Problem = InvalidConfiguration["settings"][number]

/** A setting's value, or everything wrong with it. A problem names the setting and never holds what was written. */
export type Judged<A> = Result.Result<A, Arr.NonEmptyReadonlyArray<Problem>>

/** All the values, or the problems of every one that failed, in the order the record lists them. */
export const collect = <const R extends Record<string, Judged<unknown>>>(judged: R) => {
  const problems = Object.values(judged).flatMap((result) => Result.isFailure(result) ? result.failure : [])
  return Arr.isArrayNonEmpty(problems) ? Result.fail(problems) : Result.all(judged)
}
