// Claude Code SessionStart hook that installs the plugin versions `.claude/settings.json` pins, in cloud sessions only.
//
// A cloud session starts from a cached snapshot of its environment's setup script, which a new commit does not rebuild,
// so the snapshot can hold plugins from before a pin changed. For every marketplace the settings pin to a full commit
// SHA, this hook compares that SHA with the commit each enabled plugin was installed from. When one differs, it removes
// the marketplace and adds it again at the pin: Claude Code refuses to add a marketplace whose source differs from the
// one already declared. It then checks the result, so a switch that did not work is reported and not assumed.
//
// It does nothing outside a cloud session (CLAUDE_CODE_REMOTE), so it never changes a person's own plugins, and it
// skips marketplaces the settings do not pin. A failure never stops the session.

import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync } from "node:fs"
import { homedir, tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

/** What the hook reads and runs, so a test can replace it. */
export interface Host {
  readonly installed: () => Installed
  readonly projectDir: string
  readonly runClaude: (args: readonly string[]) => void
}

export interface Installed {
  readonly plugins?: Readonly<
    Record<string, readonly { readonly gitCommitSha?: string; readonly projectPath?: string }[]>
  >
}

export interface Pin {
  readonly marketplace: string
  readonly plugins: readonly string[]
  readonly ref: string
  readonly repo: string
}

export interface Settings {
  readonly enabledPlugins?: Readonly<Record<string, unknown>>
  readonly extraKnownMarketplaces?: Readonly<
    Record<string, { readonly source: { readonly ref?: string; readonly repo?: string; readonly source: string } }>
  >
}

const FULL_SHA = /^[0-9a-f]{40}$/

/** The GitHub marketplaces the settings pin to a full commit SHA, each with its enabled plugins. */
export function pinsOf(settings: Settings): Pin[] {
  const enabled = Object.entries(settings.enabledPlugins ?? {}).filter(([, on]) => on === true).map(([id]) => id)
  return Object.entries(settings.extraKnownMarketplaces ?? {}).flatMap(([marketplace, { source }]) => {
    const plugins = enabled.filter((id) => id.endsWith(`@${marketplace}`))
    const pinned = source.source === "github" && source.repo !== undefined && FULL_SHA.test(source.ref ?? "")
    return pinned && plugins.length > 0
      ? [{ marketplace, plugins, ref: source.ref ?? "", repo: source.repo ?? "" }]
      : []
  })
}

/** The pin's plugins that are missing, or that have an install this project uses from another commit. */
export function stalePlugins(pin: Pin, installed: Installed, projectDir: string): string[] {
  return pin.plugins.filter((id) => {
    const installs = (installed.plugins?.[id] ?? []).filter(({ projectPath }) =>
      projectPath === undefined || projectPath === projectDir
    )
    return installs.length === 0 || installs.some(({ gitCommitSha }) => gitCommitSha !== pin.ref)
  })
}

/** Moves every stale pin to its commit. Returns the hook's output, or `undefined` when the plugins already match. */
export function syncPins(pins: readonly Pin[], host: Host) {
  const messages = pins
    .filter((pin) => stalePlugins(pin, host.installed(), host.projectDir).length > 0)
    .map((pin) => switchTo(pin, host))
  if (messages.length === 0) return undefined
  const message = messages.join("\n")
  return {
    hookSpecificOutput: { additionalContext: message, hookEventName: "SessionStart", reloadSkills: true },
    systemMessage: message
  }
}

function main(): void {
  if (process.env.CLAUDE_CODE_REMOTE !== "true") return
  const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd()
  const configDir = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude")
  // Outside the repository, so no command can edit the project's own settings.
  const cwd = mkdtempSync(join(tmpdir(), "plugin-pin-"))
  const output = syncPins(pinsOf(readJson(join(projectDir, ".claude/settings.json")) as Settings), {
    installed: () => {
      try {
        return readJson(join(configDir, "plugins/installed_plugins.json")) as Installed
      } catch {
        // No readable install record: every pinned plugin counts as missing.
        return {}
      }
    },
    projectDir,
    runClaude: (args) => {
      execFileSync("claude", args, { cwd, stdio: ["ignore", "ignore", "pipe"], timeout: 60_000 })
    }
  })
  if (output) process.stdout.write(`${JSON.stringify(output)}\n`)
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"))
}

function switchTo(pin: Pin, host: Host): string {
  const failures = [
    // The marketplace may not be there to remove, so the check after these commands decides success.
    ["plugin", "marketplace", "remove", pin.marketplace, "--scope", "user"],
    ["plugin", "marketplace", "add", `${pin.repo}@${pin.ref}`],
    ...pin.plugins.map((id) => ["plugin", "install", id])
  ].flatMap((args) => {
    try {
      host.runClaude(args)
      return []
    } catch (error) {
      return [`claude ${args.join(" ")}: ${error instanceof Error ? error.message : String(error)}`]
    }
  })
  const stale = stalePlugins(pin, host.installed(), host.projectDir)
  return stale.length === 0
    ? `Installed ${
      pin.plugins.join(", ")
    } at the pinned commit ${pin.ref}. If this session still shows the earlier version, run /reload-plugins.`
    : [
      `WARNING: ${
        stale.join(", ")
      } did not reach the commit ${pin.ref} that .claude/settings.json pins. Tell the person before relying on these plugins.`,
      ...failures
    ].join("\n")
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
