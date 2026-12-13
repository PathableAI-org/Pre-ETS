# Cloud sessions

Claude Code cloud sessions reach GitHub's REST API but not GraphQL. The platform proxy answers every GraphQL request
with HTTP 403, "GitHub GraphQL is not available from Claude Code sessions", and no environment setting allows it.
`gh pr` and `gh issue` subcommands fail the same way, so each step that needs them takes the REST route below.

This file holds the table until a `pathable-engineering` plugin release carries it, as proposed in
[agent-plugins#42](https://github.com/PathableAI-org/agent-plugins/issues/42); remove it then and point its links at the plugin.

**Detect it.** A command fails with that 403, or with another error that names GraphQL. Do not retry it or ask for a
network change. Use these routes for the rest of the session.

`gh api` fills `{owner}/{repo}` itself; for Pre-ETS it is `PathableAI-org/Pre-ETS`. A route marked _verified_ was run
from a cloud session against this repository and returned what the row says. A route marked _expected_ has not been run yet: confirm it on first use, then mark it
verified. When a route returns something else, correct its row.

| Step with GraphQL         | REST route                                                                                                                                                                                                                                                                                                                                          | Status                                    |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `gh pr view`              | `gh api repos/{owner}/{repo}/pulls/N` (`draft`, `base.ref`, `head.sha`, `mergeable_state`, `merged`); reviews, review comments and conversation comments at `.../pulls/N/reviews`, `.../pulls/N/comments` and `.../issues/N/comments`; check runs at `.../commits/<head SHA>/check-runs`                                                            | Verified                                  |
| Review threads            | `gh api repos/{owner}/{repo}/pulls/N/ccr/review_threads`: each thread's `resolved`, `outdated`, `path`, `line` and `comment_ids`                                                                                                                                                                                                                    | Verified                                  |
| `gh pr create`            | Push the branch, then `gh api repos/{owner}/{repo}/pulls -f title=<title> -f head=<branch> -f base=<base> -f body=<text>`; add `-F draft=true` for a draft                                                                                                                                                                                          | Expected                                  |
| `gh pr edit`              | `gh api -X PATCH repos/{owner}/{repo}/pulls/N` with `-f title=`, `-f body=` or `-f base=`; `-F body=@<file>` reads the body from a file                                                                                                                                                                                                             | Expected                                  |
| `gh pr ready`             | `gh api -X POST repos/{owner}/{repo}/pulls/N/ccr/ready_for_review`                                                                                                                                                                                                                                                                                  | Expected                                  |
| `gh pr ready --undo`      | `gh api -X POST repos/{owner}/{repo}/pulls/N/ccr/convert_to_draft`                                                                                                                                                                                                                                                                                  | Expected                                  |
| Resolving a review thread | `gh api -X POST repos/{owner}/{repo}/pulls/N/ccr/comments/<comment_id>/resolve` (or `/unresolve`), with an ID from the thread's `comment_ids`; write owner, repo, number and ID literally, one call per thread                                                                                                                                      | Expected                                  |
| `gh pr merge`             | `gh api -X PUT repos/PathableAI-org/Pre-ETS/pulls/N/merge-async -f merge_action=merge_queue`, with the literal owner and repo and no other argument, enqueues the pull request in `main`'s merge queue; then read `gh api repos/{owner}/{repo}/pulls/N/merge-async/<uuid>` with the returned `uuid`                                                 | Expected                                  |
| Stacks                    | List with `gh api repos/{owner}/{repo}/stacks`, or find a pull request's with `gh api "repos/{owner}/{repo}/stacks?pull_request=N"`. Create one with `gh api -X POST repos/{owner}/{repo}/stacks --input -` and `{"pull_requests":[<bottom>, ..., <top>]}`, or extend an open one with `POST .../stacks/<n>/add` listing only the new pull requests | Verified for the reads; creation expected |
| `gh issue view`           | `gh api repos/{owner}/{repo}/issues/N`; its comments at `.../issues/N/comments`, sub-issues at `.../issues/N/sub_issues` and blockers at `.../issues/N/dependencies/blocked_by`                                                                                                                                                                     | Verified                                  |

**Merge.** The merge route needs the approval [Approval](SKILL.md#approval) sets, and the shared skill's `merging.md`
owns how to follow it. `main` requires the merge queue: never use `merge_action=direct_merge` or the direct merge
endpoint (`PUT .../pulls/N/merge`) on it. `merge-async` on a stacked pull request merges it and every open layer below
it. The repository allows squash merges only.
