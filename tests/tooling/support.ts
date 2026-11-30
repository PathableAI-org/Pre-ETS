/** A throwaway Git repository for tooling tests. */
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

export interface SampleRepo {
  readonly commit: (message: string, files: Readonly<Record<string, string>>) => string
  readonly dir: string
  readonly git: (...args: readonly string[]) => string
  readonly remove: () => void
}

export const sampleRepo = (branch = "900-sample-impl"): SampleRepo => {
  const dir = mkdtempSync(join(tmpdir(), "verification-test-"))
  const git = (...args: readonly string[]): string =>
    execFileSync("git", args, { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim()
  const commit = (message: string, files: Readonly<Record<string, string>>): string => {
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true })
      writeFileSync(join(dir, path), content)
    }
    git("add", "--all")
    git("commit", "--quiet", "--message", message)
    return git("rev-parse", "HEAD")
  }
  git("init", "--quiet", "--initial-branch", "main")
  git("config", "user.email", "verifier@example.test")
  git("config", "user.name", "Verifier")
  git("config", "commit.gpgsign", "false")
  git("config", "core.hooksPath", "/dev/null")
  commit("plan", { "src/app.ts": "export const app = 1\n" })
  git("checkout", "--quiet", "-b", branch)
  return {
    commit,
    dir,
    git,
    remove: () => {
      rmSync(dir, { force: true, recursive: true })
    }
  }
}
