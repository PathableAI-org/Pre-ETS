/**
 * The `no-restricted-syntax` entries of `oxlint.config.ts`. The selectors only match Effect class factories, error
 * shapes and the constructs named in each message, so non-Effect code is unaffected. Errors are discriminated on
 * `_tag`, never `instanceof`, because Next.js/Turbopack can evaluate a module once per chunk and leave two copies of a
 * class in one process.
 */

/** JavaScript globals that a local binding must not shadow. Effect exports modules with several of these names. */
const shadowedGlobals =
  "/^(Array|BigInt|Boolean|Date|Error|Function|JSON|Map|Math|Number|Object|Promise|RegExp|Request|Response|Set|String|Symbol|URL)$/"

/**
 * Error messages are human-readable text. Branch on a tag, a reason, or another structured field instead.
 * Message text changes without notice and a library may reword or wrap it, so classification matches structure:
 * a `_tag`, a `reason._tag`, or a schema issue's `_tag`. If the needed structure is missing, change the error or its
 * boundary so it carries it.
 */
const messageText = "[property.name='message']"

const schemaInstanceOfError = "CallExpression[callee.object.name='Schema'][callee.property.name='instanceOf']"

const effectGen = "CallExpression[callee.object.name='Effect'][callee.property.name='gen']"
const effectGenPipe =
  `CallExpression[callee.property.name='pipe'][callee.object.callee.object.name='Effect'][callee.object.callee.property.name='gen']`

const schemaSyncCodec = "CallExpression[callee.object.name='Schema'][callee.property.name=/^(decode|encode)\\w*Sync$/]"

/** Entries for Effect error shapes; `restrictedSyntax` includes them. */
const effectRestrictedSyntax = [
  {
    message: "Discriminate on the `_tag` literal; do not mirror it in a static field.",
    selector: "PropertyDefinition[static=true][key.name='tag']"
  },
  {
    message: "Construct errors with `new X({ ... })`; do not add a static `new` factory.",
    selector: "MethodDefinition[static=true][key.name='new']"
  },
  {
    message:
      "Inside Effect code, use `Schema.decodeUnknownEffect`/`encodeEffect` so failures stay typed; a sync codec throws. Build a throwing validator outside the generator only for non-Effect callers.",
    selector: [
      `:function[generator=true] ${schemaSyncCodec}`,
      `CallExpression[callee.object.name='Effect'][callee.property.name=/^try(Promise)?$/] ${schemaSyncCodec}`
    ].join(", ")
  },
  {
    message: "Use `Schema.Defect()` for an error cause.",
    selector:
      `${schemaInstanceOfError}[arguments.0.name='Error'], ${schemaInstanceOfError}[arguments.0.property.name='Error']`
  }
]

/**
 * Production-code entry: a function that only returns `Effect.gen` should be `Effect.fn`. Tests keep the
 * `it.effect(name, () => Effect.gen(...))` thunk, which `@effect/vitest` requires.
 */
export const effectFnRestriction = {
  message:
    "A function that returns `Effect.gen` is an `Effect.fn` (named, for a span) or `Effect.fnUntraced`. Keep `Effect.gen` for inline programs.",
  selector: [
    `ArrowFunctionExpression > ${effectGen}.body`,
    `ArrowFunctionExpression > ${effectGenPipe}.body`,
    `:function:not([generator=true]) > BlockStatement > ReturnStatement > ${effectGen}.argument`,
    `:function:not([generator=true]) > BlockStatement > ReturnStatement > ${effectGenPipe}.argument`
  ].join(", ")
}

export const restrictedSyntax = [
  {
    message: "Do not branch on error message text; match a `_tag`, a `reason`, or another structured field.",
    selector: [
      `CallExpression[callee.property.name=/^(includes|startsWith|endsWith|match|matchAll|indexOf|search)$/] > MemberExpression.callee > MemberExpression.object${messageText}`,
      `CallExpression[callee.property.name=/^(test|exec)$/] > MemberExpression.arguments${messageText}`,
      `BinaryExpression[operator=/^[!=]==?$/] > MemberExpression${messageText}`,
      `SwitchStatement > MemberExpression.discriminant${messageText}`
    ].join(", ")
  },
  {
    message:
      "Do not shadow a JavaScript global. Alias the import (`import { String as Str } from \"effect\"`) or rename the binding.",
    selector: [
      "ImportSpecifier",
      "ImportDefaultSpecifier",
      "ImportNamespaceSpecifier"
    ].map((node) => `${node} > Identifier.local[name=${shadowedGlobals}]`).concat(
      [
        "VariableDeclarator > Identifier.id",
        "FunctionDeclaration > Identifier.id",
        "ClassDeclaration > Identifier.id"
      ].map((node) => `${node}[name=${shadowedGlobals}]`)
    ).join(", ")
  },
  {
    message:
      "Type the optional property `?: T | undefined` and pass the value directly instead of spreading `x === undefined ? {} : { x }`.",
    selector:
      "SpreadElement > ConditionalExpression[test.type='BinaryExpression'][test.operator=/^[!=]==$/][test.right.type='Identifier'][test.right.name='undefined']"
  },
  ...effectRestrictedSyntax
]
