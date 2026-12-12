# Working without GraphQL (cloud sessions)

Claude Code cloud sessions reach GitHub's REST API but not GraphQL. The platform proxy answers every GraphQL request
with HTTP 403, "GitHub GraphQL is not available from Claude Code sessions", and no environment setting allows it.
`gh pr` and `gh issue` subcommands fail the same way, so the steps that need them have REST or GitHub MCP tool
replacements. Every rule in the
[Git and pull request workflow](git-workflow.md) applies to them unchanged.

**Detect it.** A command fails with that 403, or with another error that names GraphQL. Do not retry it or ask for a
network change. Use the replacements below for the rest of the session.

**Status.** _Verified_ means the call was made from a cloud session against this repository and returned what the
table says. _Expected_ means the request shape comes from the proxy's error message or GitHub's documentation and has
not yet been run from a cloud session: confirm it on first use, then mark it verified here or correct it.
`{owner}/{repo}` is `PathableAI-org/Pre-ETS`; `gh api` fills those placeholders itself.

| Step with GraphQL                              | Replacement                                                                                                                                                                                                                                                                                                                                                  | Status                                   |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| `gh pr view` for draft, base, and review state | `gh api repos/{owner}/{repo}/pulls/N` (`draft`, `base.ref`, `mergeable_state`, `node_id`) and `gh api repos/{owner}/{repo}/pulls/N/ccr/review_threads`; the MCP tool `pull_request_read` for reviews, comments, and check runs                                                                                                                               | Verified for the `gh api` reads          |
| `gh pr create`                                 | The MCP tool `create_pull_request`                                                                                                                                                                                                                                                                                                                           | In use                                   |
| `gh pr edit` for title, body, or base          | The MCP tool `update_pull_request` (`title`, `body`, `base`), or `gh api -X PATCH repos/{owner}/{repo}/pulls/N -f base=<branch>`                                                                                                                                                                                                                             | MCP in use; `PATCH` expected             |
| `gh pr ready`                                  | `gh api -X POST repos/{owner}/{repo}/pulls/N/ccr/ready_for_review`, or the MCP tool `update_pull_request` with `draft: false`                                                                                                                                                                                                                                | MCP in use; route expected               |
| `gh pr ready --undo`                           | `gh api -X POST repos/{owner}/{repo}/pulls/N/ccr/convert_to_draft`, or `update_pull_request` with `draft: true`                                                                                                                                                                                                                                              | MCP in use; route expected               |
| Resolving a review thread                      | The MCP tools `resolve_review_thread` and `unresolve_review_thread`, or `gh api -X POST repos/{owner}/{repo}/pulls/N/ccr/comments/{comment_id}/resolve` (or `/unresolve`)                                                                                                                                                                                    | Expected                                 |
| `gh pr merge N --squash`                       | The MCP tool `merge_pull_request` with `merge_method: squash`, or `gh api -X PUT repos/{owner}/{repo}/pulls/N/merge-async --input -` with `{"merge_method":"squash","merge_action":"default"}` (this enqueues the pull request in the merge queue on `main`), then `gh api repos/{owner}/{repo}/pulls/N/merge-async/{uuid}` with the returned `details.uuid` | Expected                                 |
| Linking an approved stack                      | `gh api repos/{owner}/{repo}/stacks` lists stacks. Create one with `gh api -X POST repos/{owner}/{repo}/stacks --input -` and `{"pull_requests":[<bottom>, ..., <top>]}`, or extend an open one with `POST .../stacks/{n}/add` listing only the new pull requests. Check with `gh api "repos/{owner}/{repo}/stacks?pull_request=N"`                          | Verified for the read; creation expected |

**Merge.** The merge routes need the same approval as [Merge timing](git-workflow.md#merge-timing). `merge-async` on a stacked pull
request merges it and every open layer below it. `main` uses the merge queue, so `merge_action` `default` (or `merge_queue`) enqueues the pull request and the expected
`status` is `enqueued`; do not use `direct_merge` on `main`. The response's `status` is `merged`, `enqueued`, `failed`
(with `details.message`), or `pending`. Read the result route again later for a pending merge rather than polling in a
loop. The repository allows squash merges only. Project settings prompt before each merge and auto-merge route.
