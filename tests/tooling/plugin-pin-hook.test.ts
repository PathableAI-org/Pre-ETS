import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { type Installed, pinsOf, type Settings, stalePlugins, syncPins } from "../../scripts/claude/plugin-pin-hook.ts"

const OLD = "1".repeat(40)
const NEW = "2".repeat(40)
const PROJECT = "/work/project"
const hookPath = fileURLToPath(new URL("../../scripts/claude/plugin-pin-hook.ts", import.meta.url))

const settingsAt = (ref: string): Settings => ({
  enabledPlugins: { "a@shared": true, "b@shared": true, "c@other": true, "off@shared": false },
  extraKnownMarketplaces: {
    other: { source: { repo: "org/other", source: "github" } },
    shared: { source: { ref, repo: "org/shared", source: "github" } }
  }
})

const at = (sha: string): Installed => ({
  plugins: { "a@shared": [{ gitCommitSha: sha }], "b@shared": [{ gitCommitSha: sha }] }
})

/** A stand-in for the `claude` CLI that, like it, refuses to add a marketplace already declared from another source. */
const fakeHost = (start: Installed, offline = false) => {
  const commands: string[] = []
  let plugins = { ...start.plugins }
  let source: string | undefined = "org/shared"
  const verbs: Readonly<Record<string, (target: string) => void>> = {
    add: (target) => {
      if (offline) throw new Error("network down")
      if (source !== undefined) throw new Error("source doesn't match")
      source = target
    },
    install: (target) => {
      if (source === undefined) throw new Error("unknown marketplace")
      plugins = { ...plugins, [target]: [{ gitCommitSha: source.split("@")[1] ?? "unpinned" }] }
    },
    remove: () => {
      source = undefined
      plugins = {}
    }
  }
  return {
    commands,
    host: {
      installed: () => ({ plugins }),
      projectDir: PROJECT,
      runClaude: (args: readonly string[]) => {
        commands.push(args.join(" "))
        const [verb = "", target = ""] = args.filter((arg) => arg !== "plugin" && arg !== "marketplace")
        verbs[verb]?.(target)
      }
    }
  }
}

void describe("plugin pin hook", () => {
  void it("reads only marketplaces pinned to a full commit SHA, with their enabled plugins", () => {
    assert.deepEqual(pinsOf(settingsAt(NEW)), [
      { marketplace: "shared", plugins: ["a@shared", "b@shared"], ref: NEW, repo: "org/shared" }
    ])
    assert.deepEqual(pinsOf(settingsAt("main")), [])
    assert.deepEqual(pinsOf({}), [])
  })

  void it("is registered in the repository's settings, which pin the shared marketplace", () => {
    const text = readFileSync(new URL("../../.claude/settings.json", import.meta.url), "utf8")
    const settings = JSON.parse(text) as Settings & {
      readonly hooks: {
        readonly SessionStart: readonly { readonly hooks: readonly { readonly command: string }[] }[]
      }
    }
    const commands = settings.hooks.SessionStart.flatMap(({ hooks }) => hooks.map(({ command }) => command))
    assert.ok(commands.includes("node \"$CLAUDE_PROJECT_DIR/scripts/claude/plugin-pin-hook.ts\""))
    assert.deepEqual(pinsOf(settings).map(({ marketplace }) => marketplace), ["pathable"])
  })

  void it("changes nothing when the installed plugins match the pin", () => {
    const { commands, host } = fakeHost(at(NEW))
    assert.equal(syncPins(pinsOf(settingsAt(NEW)), host), undefined)
    assert.deepEqual(commands, [])
  })

  for (const [name, from, to] of [["a newer", OLD, NEW], ["an older", NEW, OLD]] as const) {
    void it(`moves installed plugins to ${name} pin`, () => {
      const { commands, host } = fakeHost(at(from))
      const output = syncPins(pinsOf(settingsAt(to)), host)
      assert.ok(output)
      assert.deepEqual(host.installed(), at(to))
      assert.equal(commands[0], "plugin marketplace remove shared --scope user")
      assert.equal(output.hookSpecificOutput.reloadSkills, true)
      assert.doesNotMatch(output.systemMessage, /WARNING/)
    })
  }

  void it("installs plugins that are missing", () => {
    const { host } = fakeHost({})
    syncPins(pinsOf(settingsAt(NEW)), host)
    assert.deepEqual(host.installed(), at(NEW))
  })

  void it("warns with the reason when the switch fails", () => {
    const { host } = fakeHost(at(OLD), true)
    const message = syncPins(pinsOf(settingsAt(NEW)), host)?.systemMessage ?? ""
    assert.match(message, /WARNING: a@shared, b@shared did not reach/)
    assert.match(message, /network down/)
  })

  void it("counts this project's installs and ignores another project's", () => {
    const [pin] = pinsOf(settingsAt(NEW))
    assert.ok(pin)
    const withInstall = (projectPath: string): Installed => ({
      plugins: { ...at(NEW).plugins, "a@shared": [{ gitCommitSha: NEW }, { gitCommitSha: OLD, projectPath }] }
    })
    assert.deepEqual(stalePlugins(pin, withInstall("/work/elsewhere"), PROJECT), [])
    assert.deepEqual(stalePlugins(pin, withInstall(PROJECT), PROJECT), ["a@shared"])
  })

  void it("does nothing outside a cloud session", () => {
    // With no CLAUDE_CODE_REMOTE the hook must stop before it reads settings or runs `claude`.
    const result = spawnSync(process.execPath, [hookPath], { encoding: "utf8", env: {} })
    assert.deepEqual([result.status, result.stdout, result.stderr], [0, "", ""])
  })
})
