# Coding conventions

These rules apply to code in every workspace under `packages/`. Each workspace's `AGENTS.md` adds its own rules, and
the root [AGENTS.md](../../AGENTS.md) holds the rules every agent follows, including
[no check suppressions](../../AGENTS.md#no-check-suppressions) and the checks to run
[before committing](../../AGENTS.md#before-committing).

## Conventions

- Repository layout, separate frontend and backend processes, and shared contracts
  follow [Architecture Constraints](../../.specify/memory/constitution.md#architecture-constraints)
  and [Principle II](../../.specify/memory/constitution.md#ii-explicit-ownership-and-authoritative-data).
  Keep implementation in its owning workspace.
- Strict TypeScript applies to all code, including non-Effect code
  ([Principle VI](../../.specify/memory/constitution.md#vi-simplicity-and-verifiable-quality)).
  `exactOptionalPropertyTypes` is on, so type an optional property you own as
  `readonly x?: T | undefined` and pass a possibly-undefined value directly. Do not
  spread `x === undefined ? {} : { x }` or branch to build two object shapes; lint
  rejects the spread. Use those forms only where a third-party type rejects
  `undefined`, and say why in a comment.
- Let TypeScript infer local types. Annotate exported signatures and values whose
  inferred type would be wrong, not every intermediate `const`.

## Module boundaries

- Modules isolate logic recursively. Use a public entry such as `lib/tenant.ts` with
  private child modules under `lib/tenant/`, for example `lib/tenant/config.ts`.
  Only the owning parent imports its children. Sibling modules and external tests
  use the parent's public interface; they must not import a sibling's children.
- Re-export child capabilities through the parent only when a current consumer needs
  them. Follow the same boundary rule when a child decomposes into further modules.
- Before adding a helper, constant, or type, search the owning workspace and the
  package that shares it (frontend-services and the Next app share cookies, cache
  headers, and host handling) for an existing one. Reuse it through its owner's public
  entry, or move it to the one module that should own it. Do not copy it.
- Introduce modules and capabilities for actual behavior, not speculative future
  consumers. A future integration or a synthetic test does not justify an unused
  provider or service contract. In particular, defer a secrets module/provider
  contract until there is a real secret to read.
- Fallow zones do not enforce this ownership rule. The frontend Bulletproof preset
  allows same-zone imports, and the frontend-services zones do not see a sibling
  importing another module's child, so such an import can pass Fallow and still
  violate this rule. Follow this rule, and use the
  [Fallow workflow](fallow.md) before changing module layout.
