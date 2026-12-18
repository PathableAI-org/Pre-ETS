// Claude Code PreToolUse hook for Bash.
//
// `.claude/settings.json` allows one merge route without a permission prompt: the REST request that adds one of this
// repository's pull requests to the merge queue (QUEUE_ALLOW_RULE). A `*` in a permission rule matches any
// characters, spaces included, so that rule on its own would also match other `gh api` writes, such as
// `.../pulls/1/reviews/2/dismissals -f message=/merge-async x`. This hook narrows it: every `gh api -X PUT` call on
// this repository's pull requests in the command that the rule could match must be exactly QUEUE_COMMAND, with no
// other argument (no `merge_method`, `commit_title` or `commit_message`). Only the start of the command or `&&`, `||`,
// `;` or a newline may come before it, so no wrapper such as `xargs` or `timeout` and no pipe can add arguments; only
// the end of the command or a shell operator may come after it. The request takes no head SHA, so this route cannot
// pin the head a person approved; the agent checks the head on GitHub immediately before it.
//
// The hook denies anything else (a hook's deny wins over an allow rule) and tells the agent the exact form; a person
// runs anything else. When the whole Bash command is one exact queue call and nothing else, the hook also returns an
// explicit `allow` decision. It never allows a compound command, even one whose only `gh api -X PUT` call is the
// exact form, because an allow covers every part of the command; such a command gets no decision and the permission
// rules decide.
//
// After enqueueing, an agent may read the request's status with STATUS_COMMAND: a GET with no method flag and no
// field, a UUID request id, and optionally one `--jq` or `-q` filter that only selects fields, so its output is a
// status value and never a command. When the whole Bash command is one such read and nothing else, the hook returns an
// explicit `allow`. It never trusts a read inside a compound command, such as a polling loop: telling a harmless loop
// from one that quotes, redefines `gh` or runs a read's output with more arguments would take a shell parser. Such a
// command is asked about like any other merge-async command, so an agent polls with single reads.
//
// A Bash command that the hook neither allows nor denies gets an explicit `ask` decision when it could send a
// merge-async request: outside heredoc bodies, it mentions `merge-async` in any letter case and runs an HTTP client
// (`gh`, `curl`, `wget` or a GitHub API URL) anywhere, or one heredoc line mentions both. The ask names the exact form
// and says any other merge-queue or merge-async request needs a person. Prose that only mentions `merge-async`, such
// as a pull request body written through a heredoc, a `grep` or a commit message in a command that runs no HTTP
// client, gets no decision, so it never stops a session for a person. A compound command whose only merge-async call
// is the exact form is not asked about: it gets no decision, as above.
// See .agents/skills/orchestrate/SKILL.md#merge-timing.

import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

/** The allow rule in `.claude/settings.json` that this hook narrows. */
export const QUEUE_ALLOW_RULE = "Bash(gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/*/merge-async *)"

/** The only command form the allow rule may let through. */
export const QUEUE_COMMAND =
  "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/<number>/merge-async -f merge_action=merge_queue"

/** The only form of a merge-async status read the hook lets through. */
export const STATUS_COMMAND =
  "gh api repos/PathableAI-org/Pre-ETS/pulls/<number>/merge-async/<request id> [--jq '<field path>' or -q '<field path>']"

const PREFIX = "gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/"
const QUEUE_ARGS = " -f merge_action=merge_queue"
// LOOSE and STRICT are matched against the text from PREFIX onwards. LOOSE covers every command the allow rule could
// match, whatever the letter case, and a bare call with no arguments. In STRICT, after the arguments only trailing
// spaces, then the end of the command or a shell operator, may follow.
const QUEUE_LOOSE = new RegExp(
  String.raw`^gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/.*/merge-async(?:\s|[;&|]|$)`,
  "is"
)
const QUEUE_STRICT = new RegExp(
  String.raw`^gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/[1-9][0-9]*/merge-async${QUEUE_ARGS}[ \t]*(?:$|[;&|\n])`
)
// The whole command, with only spaces or tabs around it, is one exact queue call.
const QUEUE_EXACT = new RegExp(
  String.raw`^[ \t]*gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/[1-9][0-9]*/merge-async${QUEUE_ARGS}[ \t]*$`
)
// A status read: the request id is a UUID, and the only other argument allowed is one `--jq` or `-q` filter of field
// paths such as `.status` or `.status // .state`, whose output cannot be a command.
const STATUS_EXACT = new RegExp(
  String.raw`^[ \t]*gh api repos/PathableAI-org/Pre-ETS/pulls/[1-9][0-9]*/merge-async/` +
    String.raw`[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}` +
    String.raw`(?: (?:--jq|-q) '\.[A-Za-z_]+(?: // \.[A-Za-z_]+)*')?[ \t]*$`
)

// Matched against the text before PREFIX: empty, or ending in `&&`, `||`, `;` or a newline that no backslash escapes
// (a line continuation would join the call to a wrapper on the line before), then spaces.
const STARTS = /(?:^|&&|\|\||;|(?<!\\)\n)[ \t]*$/

const QUEUE_DENIAL = [
  `This \`gh api -X PUT\` call on a pull request is not the exact merge-queue form that ${QUEUE_ALLOW_RULE} in .claude/settings.json allows:`,
  `  ${QUEUE_COMMAND}`,
  "with no other argument (no `merge_method`, `commit_title` or `commit_message`), nothing before it but the start of the command, `&&`, `||`, `;` or an unescaped newline, and nothing after it. Use that form, or ask a person to run any other."
].join("\n")

/** The reason the hook gives with its allow decision. */
export const QUEUE_ALLOW_REASON =
  `The command is exactly ${QUEUE_COMMAND} and nothing else, which ${QUEUE_ALLOW_RULE} in .claude/settings.json allows. This request cannot pin the head SHA, so the agent must first check that the pull request's head on GitHub equals the SHA the approval covers, and enqueues only a pull request that .agents/skills/orchestrate/SKILL.md#merge-timing lets it merge.`

export interface Payload {
  readonly tool_input?: { readonly command?: unknown }
  readonly tool_name?: string
}

/** The reason the hook gives with its allow decision for a status read. */
export const STATUS_ALLOW_REASON =
  `The command is exactly ${STATUS_COMMAND} and nothing else: a GET that reads the status of a merge-queue request and changes nothing.`

/** The whole commands the hook allows, each with the reason it gives. */
const EXACT_FORMS = [
  { form: QUEUE_EXACT, reason: QUEUE_ALLOW_REASON },
  { form: STATUS_EXACT, reason: STATUS_ALLOW_REASON }
]

/** The reason the hook gives with its ask decision. */
export const QUEUE_ASK_REASON =
  `This command mentions merge-async, and the only merge-queue request an agent may run without a person is exactly ${QUEUE_COMMAND} and nothing else. Any other merge-queue or merge-async request needs a person.`

/** The hook's stdout for a PreToolUse payload, or `undefined` to leave the decision to the permission rules. */
export function hookOutput(payload: Payload | undefined) {
  const command = payload?.tool_name === "Bash" ? payload.tool_input?.command : undefined
  if (typeof command !== "string") return undefined
  const reason = mergeCommandDenial(command)
  if (reason !== undefined) return decision("deny", reason)
  const allowed = EXACT_FORMS.find(({ form }) => form.test(command))
  if (allowed) return decision("allow", allowed.reason)
  if (mayRequestMergeAsync(command) && !onlyExactCalls(command)) return decision("ask", QUEUE_ASK_REASON)
  return undefined
}

/**
 * The reason to deny a Bash command, or `undefined` when every `gh api -X PUT` call in it that the allow rule could
 * match is the exact merge-queue form.
 */
export function mergeCommandDenial(command: string): string | undefined {
  return queueCalls(command).some(({ exact, loose }) => loose && !exact) ? QUEUE_DENIAL : undefined
}

function decision(permissionDecision: "allow" | "ask" | "deny", permissionDecisionReason: string) {
  return {
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision,
      permissionDecisionReason
    }
  }
}

function main(): void {
  let payload: Payload
  try {
    payload = JSON.parse(readFileSync(0, "utf8")) as Payload
  } catch {
    // Unreadable input: leave the decision to the permission rules.
    return
  }
  const output = hookOutput(payload)
  if (output) process.stdout.write(`${JSON.stringify(output)}\n`)
}

// A word that runs, or addresses, an HTTP client that could send the request.
const HTTP_CLIENT = /(?:^|[^\w.-])(?:gh|curl|wget)(?![\w.-])|api\.github\.com/i
const MERGE_ASYNC = /merge-async/i
// The start of a heredoc: `<<`, an optional `-`, and its delimiter word, bare or quoted.
const HEREDOC = /<<(-?)[ \t]*(["']?)([A-Za-z_][\w-]*)\2/g

interface Heredoc {
  readonly delimiter: string
  readonly strip: boolean
}

function closes(heredoc: Heredoc, line: string): boolean {
  return (heredoc.strip ? line.replace(/^\t+/, "") : line) === heredoc.delimiter
}

function heredocsOpenedBy(line: string): Heredoc[] {
  return [...line.matchAll(HEREDOC)].map((match) => ({ delimiter: match[3] ?? "", strip: match[1] === "-" }))
}

/**
 * Whether a Bash command could send a merge-async request: outside heredoc bodies it mentions `merge-async` and runs
 * an HTTP client anywhere, or a single heredoc line mentions both (a script that sends it).
 */
function mayRequestMergeAsync(command: string): boolean {
  const { bodies, outside } = splitHeredocs(command)
  if (MERGE_ASYNC.test(outside) && HTTP_CLIENT.test(outside)) return true
  return bodies.some((line) => MERGE_ASYNC.test(line) && HTTP_CLIENT.test(line))
}

/** Whether every `merge-async` mention in the command is part of an exact queue call that the hook already accepts. */
function onlyExactCalls(command: string): boolean {
  const exact = queueCalls(command).filter((call) => call.exact).length
  return exact > 0 && (command.toLowerCase().match(/merge-async/g) ?? []).length === exact
}

/**
 * Every `gh api -X PUT` call on this repository's pull requests in the command, with whether the allow rule could
 * match it (`loose`) and whether it is the exact form, in an allowed position (`exact`). The deny and ask paths both
 * read this, so they cannot disagree on what counts as exact.
 */
function queueCalls(text: string): { exact: boolean; loose: boolean }[] {
  const lower = text.toLowerCase()
  const prefix = PREFIX.toLowerCase()
  const calls: { exact: boolean; loose: boolean }[] = []
  for (let at = lower.indexOf(prefix); at !== -1; at = lower.indexOf(prefix, at + 1)) {
    const rest = text.slice(at)
    calls.push({
      exact: STARTS.test(text.slice(0, at)) && QUEUE_STRICT.test(rest),
      loose: QUEUE_LOOSE.test(rest)
    })
  }
  return calls
}

/** The command's lines outside heredoc bodies, and the lines inside them. An unterminated heredoc runs to the end. */
function splitHeredocs(command: string): { bodies: string[]; outside: string } {
  const outside: string[] = []
  const bodies: string[] = []
  const pending: Heredoc[] = []
  for (const line of command.split("\n")) {
    const open = pending[0]
    if (open === undefined) {
      outside.push(line)
      pending.push(...heredocsOpenedBy(line))
    } else if (closes(open, line)) {
      pending.shift()
    } else {
      bodies.push(line)
    }
  }
  return { bodies, outside: outside.join("\n") }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
