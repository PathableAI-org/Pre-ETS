/**
 * `pathable-effect`, the local oxlint JS plugin for Effect conventions that no built-in rule covers.
 * Identifiers are the bare class name, so a package rename cannot leave stale prefixes and `catchTag("X")` reads the
 * same as the class.
 */

/**
 * Classes whose factory's first argument is a runtime identifier: `_tag` for errors, the key for services.
 * Matches `class X extends Schema.TaggedError<X>()("X", fields)` and `class X extends Context.Service<X, S>()("X")`.
 */
const identifiedClass = [
  "[id]",
  "[superClass.callee.callee.object.name=/^(Schema|Context)$/]",
  "[superClass.callee.callee.property.name=/^(TaggedError|TaggedClass|Service)$/]"
].join("")

const identifierMatchesClass = {
  create(context) {
    const check = (node) => {
      const [identifier] = node.superClass.arguments
      if (identifier?.value === node.id.name) return
      const callee = node.superClass.callee.callee
      context.report({
        data: { className: node.id.name, factory: `${callee.object.name}.${callee.property.name}` },
        messageId: "mismatch",
        node: identifier ?? node.superClass
      })
    }
    return { [`ClassDeclaration${identifiedClass}`]: check, [`ClassExpression${identifiedClass}`]: check }
  },
  meta: {
    docs: { description: "Require Effect tags and service keys to be a string literal equal to the class name." },
    messages: {
      mismatch:
        "{{factory}} identifier must be the string literal \"{{className}}\": no package prefix, path, or constant."
    },
    schema: [],
    type: "problem"
  }
}

export default {
  meta: { name: "pathable-effect" },
  rules: { "identifier-matches-class": identifierMatchesClass }
}
