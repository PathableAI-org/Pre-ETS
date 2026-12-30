/** Combinators over Effect's `Arbitrary` that the arbitraries of written settings share. */
import { Arbitrary, Record, Schema } from "effect"

/**
 * One of the options, each as likely as the others. It shrinks towards the first, so the simplest goes there:
 * `Schema.Literals` alone never shrinks from one literal to another.
 */
export const oneOf = <K extends string, A>(options: Readonly<Record<K, Arbitrary.Arbitrary<A>>>) => {
  const names = Record.keys(options)
  return Arbitrary.schema(Schema.Literals(names), { shrink: (name) => names.slice(0, names.indexOf(name)) }).pipe(
    Arbitrary.flatMap((name) => options[name])
  )
}

/** One of the texts, shrinking towards the first. */
export const literals = (...texts: readonly string[]) =>
  Arbitrary.schema(Schema.Literals(texts), { shrink: (text) => texts.slice(0, texts.indexOf(text)) })

/** The parts one after another. */
export const joined = (...parts: readonly Arbitrary.Arbitrary<string>[]) =>
  Arbitrary.all(parts).pipe(Arbitrary.map((texts) => texts.join("")))
