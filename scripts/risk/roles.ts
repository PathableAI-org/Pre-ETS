/** The review roles a change requires. */
import { basename } from "node:path"

import { matchesAny, type RiskConfig, ruleReasons } from "./paths.ts"

export interface Floors {
  readonly blastRadius: string
  readonly data: string
  readonly regulatory: string
  readonly reversibility: string
}

export interface Role {
  readonly reasons: readonly string[]
  readonly role:
    | "architecture-reviewer"
    | "checker"
    | "code-reviewer"
    | "scope-reviewer"
    | "security-reviewer"
    | "ux-reviewer"
    | "verifier"
}

export interface RoleFile {
  readonly addedLines: readonly string[]
  readonly after?: string | undefined
  readonly before?: string | undefined
  readonly path: string
  readonly previousPath?: string | undefined
  readonly status: "A" | "D" | "M" | "R"
}

/** The seven roles in review order. */
export const roleOrder: readonly Role["role"][] = [
  "code-reviewer",
  "scope-reviewer",
  "security-reviewer",
  "architecture-reviewer",
  "ux-reviewer",
  "verifier",
  "checker"
]

const dependencyKinds = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]

const keysOf = (json: string | undefined, kind: string): readonly string[] => {
  try {
    const parsed: unknown = JSON.parse(json ?? "{}")
    const section = typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)[kind]
      : undefined
    return typeof section === "object" && section !== null ? Object.keys(section) : []
  } catch {
    return []
  }
}

const newDependencies = (file: RoleFile): readonly string[] => {
  if (basename(file.path) !== "package.json" || file.before === undefined || file.after === undefined) return []
  return dependencyKinds.flatMap((kind) => {
    const before = new Set(keysOf(file.before, kind))
    return keysOf(file.after, kind).filter((name) => !before.has(name)).map((name) =>
      `${file.path}: new dependency ${name}`
    )
  })
}

const reexportPattern = /\bexport\s+(?:type\s+)?(?:\*(?:\s+as\s+[\w$]+)?|\{[^}]*\})\s*from\s*["']([^"']+)["']/g

const reexported = (source: string | undefined): ReadonlySet<string> =>
  new Set([...(source ?? "").matchAll(reexportPattern)].flatMap((match) => match[1] === undefined ? [] : [match[1]]))

const newExports = (config: RiskConfig) => (file: RoleFile): readonly string[] => {
  if (!config.entryPoints.includes(file.path)) return []
  const before = reexported(file.before)
  return [...reexported(file.after)].filter((specifier) => !before.has(specifier)).map((specifier) =>
    `${file.path}: new module exported from a package entry point (${specifier})`
  )
}

const architectureReasons = (files: readonly RoleFile[], config: RiskConfig, floors: Floors): readonly string[] => [
  ...(floors.blastRadius === "B3" ? ["blast radius B3"] : []),
  ...files.filter((file) => file.status === "A" && matchesAny(file.path, ["packages/*/package.json"])).map((file) =>
    `${file.path}: new package`
  ),
  ...files.flatMap(newDependencies),
  ...files.flatMap(newExports(config)),
  ...ruleReasons(config.architecture, files)
]

const verifierReasons = (floors: Floors): readonly string[] => [
  ...(floors.reversibility === "R3" ? ["reversibility R3"] : []),
  ...(floors.blastRadius === "B3" ? ["blast radius B3"] : []),
  ...(floors.data === "D2" || floors.data === "D3" ? [`data ${floors.data}`] : []),
  ...(floors.regulatory === "none" ? [] : [`regulatory: ${floors.regulatory}`])
]

const securityReasons = (files: readonly RoleFile[], config: RiskConfig, floors: Floors): readonly string[] => [
  ...(floors.data === "D2" || floors.data === "D3" ? [`data ${floors.data}`] : []),
  ...(floors.regulatory === "none" ? [] : [`regulatory: ${floors.regulatory}`]),
  ...ruleReasons(config.security, files)
]

/** The roles a change requires, in review order; `files` are the non-excluded files. */
export const requiredRoles = (files: readonly RoleFile[], config: RiskConfig, floors: Floors): readonly Role[] => {
  const candidates: readonly Role[] = [
    { reasons: ["always"], role: "code-reviewer" },
    { reasons: ["always"], role: "scope-reviewer" },
    { reasons: securityReasons(files, config, floors), role: "security-reviewer" },
    { reasons: architectureReasons(files, config, floors), role: "architecture-reviewer" },
    { reasons: ruleReasons(config.ui, files), role: "ux-reviewer" },
    { reasons: verifierReasons(floors), role: "verifier" },
    { reasons: ruleReasons(config.guidance, files), role: "checker" }
  ]
  return candidates.filter((candidate) => candidate.reasons.length > 0).map((candidate) => ({
    reasons: [...new Set(candidate.reasons)].sort(),
    role: candidate.role
  }))
}
