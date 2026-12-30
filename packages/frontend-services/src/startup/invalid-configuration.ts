/** How one setting is read from a `ConfigProvider`, and what is wrong with a configuration. */
import { Array as Arr, Config, type ConfigProvider, Effect, Option, Result, Schema } from "effect"

import { settingNames } from "./environment.js"

const SettingName = Schema.Literals(settingNames)

/** No field can hold a setting's value. */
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

/**
 * Reads one setting at a time, since `Config.all` stops at the first failure. A problem names the setting and drops the
 * error, which holds what was written.
 */
const read = <A>(
  provider: ConfigProvider.ConfigProvider,
  setting: Problem["setting"],
  schema: Schema.Codec<A, string>
) =>
  Config.option(Config.schema(schema, setting)).parse(provider).pipe(
    Effect.result,
    Effect.map(Result.mapError(() => [{ problem: "Invalid" as const, setting }] as const))
  )

/** A setting that must be set. Unset or empty, it is missing. */
export const required = <A>(
  provider: ConfigProvider.ConfigProvider,
  setting: Problem["setting"],
  schema: Schema.Codec<A, string>
): Effect.Effect<Judged<A>> =>
  Effect.map(
    read(provider, setting, schema),
    Result.flatMap(Option.match({
      onNone: () => Result.fail([{ problem: "Missing" as const, setting }] as const),
      onSome: (value) => Result.succeed(value)
    }))
  )

/** A setting that gives `fallback` when it is unset or empty. A value that breaks its rule is still invalid. */
export const optional = <A, B>(
  provider: ConfigProvider.ConfigProvider,
  setting: Problem["setting"],
  schema: Schema.Codec<A, string>,
  fallback: B
): Effect.Effect<Judged<A | B>> =>
  Effect.map(read(provider, setting, schema), Result.map(Option.getOrElse(() => fallback)))
