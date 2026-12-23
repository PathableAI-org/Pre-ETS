/**
 * ESLint's `no-restricted-syntax` as a local oxlint JS plugin, because oxlint has no built-in equivalent. Each option is
 * a `{ selector, message }` entry; every node the selector matches is reported with the message.
 */

const noRestrictedSyntax = {
  create(context) {
    return Object.fromEntries(
      context.options.map(({ message, selector }) => [selector, (node) => context.report({ message, node })])
    )
  },
  meta: {
    docs: { description: "Refuse the syntax that the configured selectors match." },
    schema: {
      items: {
        additionalProperties: false,
        properties: { message: { type: "string" }, selector: { type: "string" } },
        required: ["message", "selector"],
        type: "object"
      },
      type: "array"
    },
    type: "suggestion"
  }
}

export default {
  meta: { name: "pathable-syntax" },
  rules: { "no-restricted-syntax": noRestrictedSyntax }
}
