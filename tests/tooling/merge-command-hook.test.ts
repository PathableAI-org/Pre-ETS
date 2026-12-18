import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import {
  hookOutput,
  mergeCommandDenial,
  QUEUE_ALLOW_REASON,
  QUEUE_ALLOW_RULE,
  QUEUE_ASK_REASON,
  QUEUE_COMMAND,
  STATUS_ALLOW_REASON,
  STATUS_COMMAND
} from "../../scripts/claude/merge-command-hook.ts"

interface Settings {
  readonly hooks: {
    readonly PreToolUse: readonly {
      readonly hooks: readonly { readonly command: string }[]
      readonly matcher: string
    }[]
  }
  readonly permissions: {
    readonly allow: readonly string[]
    readonly ask: readonly string[]
    readonly deny: readonly string[]
  }
}

const settings = JSON.parse(
  readFileSync(new URL("../../.claude/settings.json", import.meta.url), "utf8")
) as Settings
const hookPath = fileURLToPath(new URL("../../scripts/claude/merge-command-hook.ts", import.meta.url))

const QUEUE = "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/1042/merge-async -f merge_action=merge_queue"
const DIRECT = "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/1042/merge -f merge_method=squash"

const denies = (command: string) => mergeCommandDenial(command) !== undefined
const decide = (command: string) =>
  hookOutput({ tool_input: { command }, tool_name: "Bash" })?.hookSpecificOutput.permissionDecision

// A permission rule as Claude Code reads it: `*` matches any characters. The trailing ` *` is also taken to match
// nothing, which is wider than Claude Code.
const ruleMatches = (rule: string, command: string) => {
  const pattern = rule.slice("Bash(".length, -1)
  const source = pattern
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*")
    .replace(/ \.\*$/, "(?: .*)?")
  return new RegExp(`^${source}$`, "s").test(command)
}

interface Output {
  readonly hookSpecificOutput: { readonly permissionDecision: string }
}

const run = (command: string) =>
  spawnSync(process.execPath, [hookPath], {
    encoding: "utf8",
    input: JSON.stringify({ tool_input: { command }, tool_name: "Bash" })
  })

void describe("merge-queue permission settings", () => {
  void it("allows the exact request, asks for direct merges, denies auto-merge and runs the hook", () => {
    const { allow, ask, deny } = settings.permissions
    assert.ok(allow.includes(QUEUE_ALLOW_RULE))
    assert.equal(QUEUE_COMMAND.replace("<number>", "1042"), QUEUE)
    for (const rule of [
      "Bash(gh api *pulls/*/merge)",
      "Bash(gh api *pulls/*/merge *)",
      "Bash(gh pr merge *)",
      "Bash(gh stack merge *)"
    ]) {
      assert.ok(ask.includes(rule), rule)
    }
    for (const rule of [
      "mcp__github__enable_pr_auto_merge",
      "Bash(gh api *auto_merge*)",
      "Bash(curl *auto_merge*)",
      "Bash(gh api *enablePullRequestAutoMerge*)"
    ]) {
      assert.ok(deny.includes(rule), rule)
    }
    // No ask rule may match the queue request, because an ask rule outranks an allow rule.
    for (const rule of ask.filter((entry) => entry.startsWith("Bash("))) {
      assert.equal(ruleMatches(rule, QUEUE), false, rule)
    }
    const commands = settings.hooks.PreToolUse.filter(({ matcher }) => matcher === "Bash").flatMap(({ hooks }) =>
      hooks.map(({ command }) => command)
    )
    assert.ok(commands.includes("node \"$CLAUDE_PROJECT_DIR/scripts/claude/merge-command-hook.ts\""))
  })
})

void describe("merge-queue hook", () => {
  void it("lets the exact form through with an explicit allow", () => {
    assert.equal(ruleMatches(QUEUE_ALLOW_RULE, QUEUE), true)
    for (
      const command of [
        QUEUE,
        `${QUEUE} `,
        `  ${QUEUE}\t`,
        "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/7/merge-async -f merge_action=merge_queue"
      ]
    ) {
      assert.equal(denies(command), false, command)
      assert.equal(decide(command), "allow", command)
    }
    assert.deepEqual(hookOutput({ tool_input: { command: QUEUE }, tool_name: "Bash" }), {
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "allow",
        permissionDecisionReason: QUEUE_ALLOW_REASON
      }
    })
    assert.equal(hookOutput({ tool_input: { command: QUEUE }, tool_name: "Edit" }), undefined)
  })

  void it("leaves a direct merge and other commands to the permission rules", () => {
    for (
      const command of [
        DIRECT,
        "git status"
      ]
    ) {
      assert.equal(ruleMatches(QUEUE_ALLOW_RULE, command), false, command)
      assert.equal(denies(command), false, command)
      assert.equal(decide(command), undefined, command)
    }
  })

  void it("denies every other command the rule matches, naming the exact form", () => {
    for (
      const command of [
        `${QUEUE} -f merge_method=squash`,
        `${QUEUE} -f commit_title=x`,
        `${QUEUE} -f commit_message=x`,
        "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/1042/merge-async -f merge_method=squash -f merge_action=merge_queue",
        "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/1042/merge-async -f merge_action=merge",
        "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/1042/merge-async -f merge_action=merge_queue_x",
        "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/1042/merge-async -F merge_action=merge_queue",
        "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/1042/merge-async --input body.json",
        "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/0/merge-async -f merge_action=merge_queue",
        "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/x/merge-async -f merge_action=merge_queue",
        "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/1/2/merge-async -f merge_action=merge_queue",
        `${QUEUE} -X DELETE`,
        `${QUEUE} x`,
        `${QUEUE}\r`,
        `${QUEUE}#x`,
        `${QUEUE} > out`,
        "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/1042/merge-async",
        "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/1042/merge-async ",
        "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/1/reviews/2/dismissals -f message=/merge-async x"
      ]
    ) {
      assert.equal(ruleMatches(QUEUE_ALLOW_RULE, command), true, `rule matches: ${command}`)
      assert.equal(mergeCommandDenial(command)?.includes(QUEUE_COMMAND), true, command)
      assert.equal(decide(command), "deny", command)
    }
    for (
      const command of [
        "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/1042/merge-async; git status",
        "git status && gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/1042/merge-async",
        `${QUEUE}; ${QUEUE} -f merge_method=squash`,
        `git status && ${QUEUE} -f commit_title=x`
      ]
    ) {
      assert.equal(decide(command), "deny", command)
    }
  })

  void it("denies another letter case of the repository too", () => {
    assert.equal(
      decide("gh api -X PUT repos/pathableai-org/pre-ets/pulls/1/merge-async -f merge_action=merge_queue"),
      "deny"
    )
  })

  void it("denies a queue call behind a wrapper or a pipe", () => {
    for (
      const command of [
        `xargs ${QUEUE}`,
        `echo -f merge_method=squash | xargs ${QUEUE}`,
        `timeout 30 ${QUEUE}`,
        `env GH_HOST=x ${QUEUE}`,
        `sudo ${QUEUE}`,
        `nice ${QUEUE}`,
        `cat body.json | ${QUEUE}`,
        `(${QUEUE})`,
        `sleep 1 & ${QUEUE}`,
        `timeout 30 \\\n  ${QUEUE}`
      ]
    ) {
      assert.equal(denies(command), true, command)
      assert.equal(decide(command), "deny", command)
    }
  })

  void it("gives a compound command that holds the exact form no decision", () => {
    for (
      const command of [
        `git fetch origin && ${QUEUE}`,
        `git fetch origin || ${QUEUE}`,
        `git fetch origin; ${QUEUE}`,
        `git fetch origin\n${QUEUE}`,
        `${QUEUE} && git status`,
        `${QUEUE}; echo queued`,
        `${QUEUE} | jq .uuid`,
        `${QUEUE}&&git status`,
        `${QUEUE};git status`,
        `${QUEUE}|jq .uuid`,
        `${QUEUE} &`,
        `${QUEUE}\n`,
        `${QUEUE}; echo /merge x`
      ]
    ) {
      assert.equal(denies(command), false, command)
      assert.equal(decide(command), undefined, command)
    }
  })

  void it("prints a decision from the hook script only when it allows or denies", () => {
    const allowed = run(QUEUE)
    assert.equal(allowed.status, 0)
    assert.equal((JSON.parse(allowed.stdout) as Output).hookSpecificOutput.permissionDecision, "allow")
    const denied = run(`${QUEUE} -f merge_method=squash`)
    assert.equal(denied.status, 0)
    assert.equal((JSON.parse(denied.stdout) as Output).hookSpecificOutput.permissionDecision, "deny")
    const quiet = run(`${QUEUE} && git status`)
    assert.equal(quiet.status, 0)
    assert.equal(quiet.stdout, "")
    const unreadable = spawnSync(process.execPath, [hookPath], { encoding: "utf8", input: "not json" })
    assert.equal(unreadable.status, 0)
    assert.equal(unreadable.stdout, "")
  })
})

void describe("merge-queue hook asks about other merge-async commands", () => {
  void it("asks about gh api -X PUT repos/{owner}/{repo}/pulls/12/merge-async -f merge_action=direct_merge", () => {
    const command = "gh api -X PUT repos/{owner}/{repo}/pulls/12/merge-async -f merge_action=direct_merge"
    assert.equal(denies(command), false)
    assert.equal(decide(command), "ask")
    assert.equal(mergeCommandDenial(command), undefined)
  })

  void it("asks about gh api -X PUT repos/{owner}/{repo}/pulls/12/merge-async --input -", () => {
    const command = "gh api -X PUT repos/{owner}/{repo}/pulls/12/merge-async --input -"
    assert.equal(denies(command), false)
    assert.equal(decide(command), "ask")
    assert.equal(mergeCommandDenial(command), undefined)
  })

  void it("asks about gh api --method PUT repos/PathableAI-org/Pre-ETS/pulls/12/merge-async -f merge_action=direct_merge", () => {
    const command = "gh api --method PUT repos/PathableAI-org/Pre-ETS/pulls/12/merge-async -f merge_action=direct_merge"
    assert.equal(denies(command), false)
    assert.equal(decide(command), "ask")
    assert.equal(mergeCommandDenial(command), undefined)
  })

  void it("asks about gh api repos/PathableAI-org/Pre-ETS/pulls/12/merge-async -X PUT -f merge_action=direct_merge", () => {
    const command = "gh api repos/PathableAI-org/Pre-ETS/pulls/12/merge-async -X PUT -f merge_action=direct_merge"
    assert.equal(denies(command), false)
    assert.equal(decide(command), "ask")
    assert.equal(mergeCommandDenial(command), undefined)
  })

  void it("asks about gh api -XPUT repos/PathableAI-org/Pre-ETS/pulls/12/merge-async -f merge_action=merge_queue", () => {
    const command = "gh api -XPUT repos/PathableAI-org/Pre-ETS/pulls/12/merge-async -f merge_action=merge_queue"
    assert.equal(denies(command), false)
    assert.equal(decide(command), "ask")
    assert.equal(mergeCommandDenial(command), undefined)
  })

  void it("asks about gh api -X PUT /repos/PathableAI-org/Pre-ETS/pulls/12/merge-async -f merge_action=merge_queue", () => {
    const command = "gh api -X PUT /repos/PathableAI-org/Pre-ETS/pulls/12/merge-async -f merge_action=merge_queue"
    assert.equal(denies(command), false)
    assert.equal(decide(command), "ask")
    assert.equal(mergeCommandDenial(command), undefined)
  })

  void it("asks about gh api -X PUT repos/PathableAI-org/styles/pulls/12/merge-async -f merge_action=merge_queue", () => {
    const command = "gh api -X PUT repos/PathableAI-org/styles/pulls/12/merge-async -f merge_action=merge_queue"
    assert.equal(denies(command), false)
    assert.equal(decide(command), "ask")
    assert.equal(mergeCommandDenial(command), undefined)
  })

  void it("asks about a status read whose request id is not a UUID, and names the exact form", () => {
    const command = "gh api repos/PathableAI-org/Pre-ETS/pulls/12/merge-async/abc"
    assert.equal(decide(command), "ask")
    assert.equal(
      hookOutput({ tool_input: { command }, tool_name: "Bash" })?.hookSpecificOutput.permissionDecisionReason,
      QUEUE_ASK_REASON
    )
    assert.equal(QUEUE_ASK_REASON.includes(QUEUE_COMMAND), true)
  })

  void it("still gives an exact call inside a compound command no decision", () => {
    for (const command of [`${QUEUE} | cat`, `${QUEUE} && git status`]) {
      assert.equal(decide(command), undefined, command)
    }
  })

  void it("asks about a compound command with an exact call and another merge-async call", () => {
    const command = `${QUEUE} && gh api -X PUT repos/{owner}/{repo}/pulls/1/merge-async -f merge_action=direct_merge`
    assert.equal(denies(command), false)
    assert.equal(decide(command), "ask")
  })
})

void describe("merge-queue hook leaves prose that mentions merge-async to the permission rules", () => {
  // The body of a pull request written through a heredoc, then sent from a file: no line sends merge-async.
  const bodyEdit = [
    "git push -q origin docs/routes; python3 - <<'EOF'",
    "b = open('body.md').read()",
    "b = b.replace('X', '| `PUT pulls/N/merge-async -f merge_action=merge_queue` | after approval |')",
    "open('body.md', 'w').write(b)",
    "EOF",
    "gh api -X PATCH repos/PathableAI-org/Pre-ETS/pulls/788 -F body=@body.md --jq '.head.sha'"
  ].join("\n")

  for (const command of [
    bodyEdit,
    "grep -rn merge-async .agents docs | head",
    "cat docs/operations/README.md | grep -i merge-async",
    "git commit -q -m \"docs: name the merge-async route\" && git push -q origin docs/routes",
    "cat > body.md <<-EOF\n\tEnqueue with merge-async once approved.\n\tEOF\ngh api -X PATCH repos/PathableAI-org/Pre-ETS/pulls/1 -F body=@body.md"
  ]) {
    void it(`gives no decision for ${command.split("\n", 1).join("")}`, () => {
      assert.equal(denies(command), false)
      assert.equal(decide(command), undefined)
    })
  }

  void it("still asks when a heredoc line sends merge-async", () => {
    const command =
      "bash <<'EOF'\ngh api --method PUT repos/PathableAI-org/Pre-ETS/pulls/1/merge-async -f merge_action=merge\nEOF"
    assert.equal(decide(command), "ask")
  })

  void it("still asks when the path is built outside a heredoc and an HTTP client runs", () => {
    for (const command of [
      "U=repos/PathableAI-org/Pre-ETS/pulls/1/merge-async; gh api -X PUT $U -f merge_action=merge",
      "curl -X PUT https://api.github.com/repos/PathableAI-org/Pre-ETS/pulls/1/merge-async",
      "git commit -m \"x merge-async\" && gh pr view 1"
    ]) {
      assert.equal(decide(command), "ask", command)
    }
  })
})

void describe("merge-queue hook lets a session read a merge-queue request's status", () => {
  const ID = "23b85e1e-38ba-492f-bca3-8f34732b2b54"
  const STATUS = `gh api repos/PathableAI-org/Pre-ETS/pulls/876/merge-async/${ID}`

  void it("allows exactly one status read, with or without a field-path filter", () => {
    assert.equal(STATUS_COMMAND.replace("<number>", "876").replace("<request id>", ID).replace(/ \[.*\]$/, ""), STATUS)
    for (const command of [STATUS, `${STATUS} `, `${STATUS} --jq '.status'`, `${STATUS} -q '.status // .state'`]) {
      assert.equal(denies(command), false, command)
      assert.equal(decide(command), "allow", command)
    }
    assert.equal(
      hookOutput({ tool_input: { command: STATUS }, tool_name: "Bash" })?.hookSpecificOutput.permissionDecisionReason,
      STATUS_ALLOW_REASON
    )
  })

  void it("asks about a status read inside any compound command, a polling loop included", () => {
    const J = `-q '"gh api repos/PathableAI-org/Pre-ETS/pulls/876/merge" + "-async/${ID}"'`
    for (
      const command of [
        `for i in 1 2 3 4 5; do s=$(${STATUS} --jq '.status // .state'); echo "$i $s"; case "$s" in enqueued|merged|failed) break;; esac; sleep 12; done`,
        `${STATUS} --jq '.status' && git status`,
        `${QUEUE} && sleep 5 && ${STATUS}`,
        `until [ "$(${STATUS} -q '.status')" = merged ]; do sleep 10; done`,
        `${STATUS} | jq .status`,
        `while true; do\n  ${STATUS}\n  sleep 10\ndone`,
        `x=$'\\';${STATUS};'; y=\${x#*;}; \${y%;} -X DELETE`,
        `x="\${u:-";${STATUS};"}"; \${x//;/} -X DELETE`,
        `x="$( (:); echo ";${STATUS};" )"; \${x//;/} -X DELETE`,
        `: # it's\nx='\n;${STATUS};\n'; \${x//;/} -X DELETE`,
        `gh() { command gh "$@" -X DELETE; }; ${STATUS}`,
        `for i in 1 2; do c=$(${STATUS} ${J}); $c -X DELETE; done`,
        `$(${STATUS} ${J}) -X DELETE`
      ]
    ) {
      assert.equal(denies(command), false, command)
      assert.equal(decide(command), "ask", command)
    }
  })

  void it("still asks when a read could write or carries anything else", () => {
    for (
      const command of [
        `${STATUS} -X PUT -f merge_action=merge`,
        `${STATUS} -f merge_action=merge`,
        `${STATUS} --method DELETE`,
        `${STATUS} --input body.json`,
        `${STATUS} --jq '.status' -X PUT`,
        `${STATUS} --jq '"gh api x"'`,
        `${STATUS} --jq '.status | ascii_downcase'`,
        `${STATUS} --jq '.[0]'`,
        `${STATUS} --jq ".status"`,
        `${STATUS} --jq '.status' --jq '.state'`,
        `gh api -X DELETE repos/PathableAI-org/Pre-ETS/pulls/876/merge-async/${ID}`,
        `gh api --method POST repos/PathableAI-org/Pre-ETS/pulls/876/merge-async/${ID}`,
        `echo -X PUT | xargs ${STATUS}`,
        `timeout 30 ${STATUS}`,
        `${STATUS} > out`,
        `gh api repos/PathableAI-org/Pre-ETS/pulls/876/merge-async/${ID}/x`,
        `gh api repos/PathableAI-org/Pre-ETS/pulls/876/merge-async/${ID}/../../merge`,
        `gh api repos/PathableAI-org/other/pulls/876/merge-async/${ID}`,
        `${STATUS}; gh api -X PUT repos/{owner}/{repo}/pulls/1/merge-async -f merge_action=direct_merge`,
        `${STATUS}; curl -X PUT https://api.github.com/repos/PathableAI-org/Pre-ETS/pulls/1/merge-async`,
        `echo -X DELETE | xargs -E do ${STATUS}`,
        `xargs -a do ${STATUS}`,
        `xargs -E then ${STATUS}`,
        `c="\n${STATUS}\n"; $c -X DELETE`,
        `c='; ${STATUS};'; \${c//;/} -X DELETE`,
        `eval "${STATUS} -X DELETE"`,
        `x=\`${STATUS}\`; echo $x`,
        `while read -r l; do $l -X DELETE; done <<'EOF'\n${STATUS}\nEOF`,
        `xargs -L1 sh -c '"$0" "$@" -X DELETE' <<'EOF'\n${STATUS}\nEOF`
      ]
    ) {
      assert.equal(decide(command), "ask", command)
    }
  })
})
