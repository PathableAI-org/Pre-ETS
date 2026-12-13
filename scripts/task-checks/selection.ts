/**
 * Chooses the checks a change needs from its changed paths. Pure: it reads nothing from disk or Git.
 *
 * Always: `pnpm typecheck`, `build`, `lint`, `format:check`, `check:unused`, `check:health` and `check:changes`. When
 * a changed file under `.agents/` or `.claude/` still exists: `dprint check` of those files. When a path under
 * `scripts/` or `tests/tooling/` changed: `pnpm test:tooling`. For each changed `packages/<dir>/`: its `test`,
 * `test:unit` and `test:integration` scripts, in that order, through `pnpm --filter`. When a `.md` path changed: the
 * link check. Last, each `--extra` command in the order given.
 *
 * The selection says only what runs and in what order. How it runs is `stages.ts`: three fixed stages (formatting,
 * lint and typecheck; build and the Fallow checks; tests and extras), concurrent only where checks share no output,
 * and no later stage after a failed one. A fix round (`--since`) feeds this same selection the paths changed since a
 * recorded full pass instead of since the merge base.
 */

/** A check to run: a shell command, or the in-process link check when `command` is undefined. */
export interface CheckSpec {
  readonly command: string | undefined
  /** True for an `--extra` command, which the stages treat as unknown and exclusive. */
  readonly extra?: true
  readonly name: string
}

export interface NotRun {
  readonly name: string
  readonly reason: string
}

/** A workspace package as the selection sees it: its directory under `packages/`, name and whether it has scripts. */
export interface PackageInfo {
  readonly dir: string
  readonly name: string
  readonly scripts: readonly string[]
}

export interface Selection {
  readonly checks: readonly CheckSpec[]
  readonly notRun: readonly NotRun[]
}

export interface SelectionInput {
  readonly changed: readonly string[]
  /** Changed paths that still exist in the working tree. */
  readonly existing: readonly string[]
  readonly extras: readonly string[]
  readonly packages: readonly PackageInfo[]
  /** The commands that always run; defaults to `standingChecks`. */
  readonly standing?: readonly string[] | undefined
}

export const linkCheckName = "links: changed Markdown and the files linking to it"

export const standingChecks: readonly string[] = [
  "pnpm typecheck",
  "pnpm build",
  "pnpm lint",
  "pnpm format:check",
  "pnpm check:unused",
  "pnpm check:health",
  "pnpm check:changes"
]

const underAny = (paths: readonly string[], prefixes: readonly string[]): boolean =>
  paths.some((path) => prefixes.some((prefix) => path.startsWith(prefix)))

const shellCheck = (command: string): CheckSpec => ({ command, name: command })

const quote = (path: string): string => `'${path.replaceAll("'", "'\\''")}'`

const formatCheck = (input: SelectionInput): readonly CheckSpec[] => {
  const files = input.existing.filter((path) => underAny([path], [".agents/", ".claude/"]))
  return files.length === 0 ? [] : [shellCheck(`pnpm exec dprint check --allow-no-files ${files.map(quote).join(" ")}`)]
}

const testScripts = ["test", "test:unit", "test:integration"]

const moduleChecks = (input: SelectionInput): readonly CheckSpec[] =>
  input.packages.filter((info) => underAny(input.changed, [`packages/${info.dir}/`])).flatMap((info) =>
    testScripts.filter((script) => info.scripts.includes(script)).map((script) =>
      shellCheck(`pnpm --filter ${info.name} run ${script}`)
    )
  )

const conditional = (selected: boolean, checks: readonly CheckSpec[], notRun: NotRun): Selection =>
  selected ? { checks, notRun: [] } : { checks: [], notRun: [notRun] }

const dprintNotRun: NotRun = {
  name: "dprint check of .agents/ and .claude/",
  reason: "no changed file under .agents/ or .claude/"
}

const toolingNotRun: NotRun = {
  name: "pnpm test:tooling",
  reason: "no change under scripts/ or tests/tooling/"
}

const modulesNotRun: NotRun = { name: "module tests", reason: "no change under packages/" }

const linksNotRun: NotRun = { name: linkCheckName, reason: "no changed Markdown" }

const combine = (parts: readonly Selection[]): Selection => ({
  checks: parts.flatMap((part) => part.checks),
  notRun: parts.flatMap((part) => part.notRun)
})

/** The ordered checks for a change, and the conditional checks it did not select with the reason. */
export const selectChecks = (input: SelectionInput): Selection => {
  const format = formatCheck(input)
  const modules = moduleChecks(input)
  return combine([
    { checks: (input.standing ?? standingChecks).map(shellCheck), notRun: [] },
    conditional(format.length > 0, format, dprintNotRun),
    conditional(
      underAny(input.changed, ["scripts/", "tests/tooling/"]),
      [shellCheck("pnpm test:tooling")],
      toolingNotRun
    ),
    conditional(modules.length > 0, modules, modulesNotRun),
    conditional(
      input.changed.some((path) => path.endsWith(".md")),
      [{ command: undefined, name: linkCheckName }],
      linksNotRun
    ),
    { checks: input.extras.map((command): CheckSpec => ({ ...shellCheck(command), extra: true })), notRun: [] }
  ])
}
