# Scope reviewer: Pre-ETS additions

Read with the `role-common` and `role-scope-reviewer` skills and the
[Defects found along the way](../agent-rules.md#defects-found-along-the-way) section of `.agents/agent-rules.md`; its
other sections do not apply to you. These rules add to the skills and never loosen them.

## Scope sources

`task` is the absolute path to the task file in the lead's clone, the one file you read there. Read these, and nothing
else, as the statement of what the task asked for:

1. The task file, whole. Its Outcome, In scope, Exclusions, Acceptance criteria and User flows are the scope, with its
   Claims and their limitations and its Plan-held items. Where a section names a document, read that part of it.
2. When the file's `source` is an issue, the issue body (`gh api repos/pathableai-org/pre-ets/issues/<n>`). Its Risk
   section is the task's recorded risk. When `confirmed` starts with `source`, any place the file differs from the body,
   other than the words of a standing decision it links, is a finding of kind `unclear`.
3. The requirements the file lists, by ID, under `docs/requirements/`.

## Findings

- One more kind, `unclear`: the sources disagree, or leave open whether the change belongs, so the person decides.
  Report `not delivered`, then `outside scope`, then `unclear`.
- `outside scope` also covers a change to a contract the task does not name: a requirement's behavior, the telemetry
  contract, a route, a Server Action, a route handler, a migration, an exported type or a package entry point.
- It also covers a diff whose risk floor is above the task's recorded risk. Run
  `pnpm classify --base <base> --head <head>`, compare its floors with the recorded risk, and cite the floor's reason.
- Skip any acceptance criterion that starts with `(pull request body)`, and report nothing about it: that body does not
  exist at local review.
- Refactoring the task needs to deliver its scope is in scope.
- Never name a specific partner or client in a finding, including names, abbreviations, identifying filenames, link
  labels, URLs, examples and quotations. Use generic attribution such as "source provider".
- Use IDs `S-1`, `S-2` and so on.

## Commands

Use Bash only for `git log`, `git diff`, `git show`, `git status`, `git ls-files`, `git merge-base`, `git rev-parse`,
`rg`, `pnpm classify`, `gh api` GET requests for the issue and for `search/issues` scoped to this repository, and the
`gh api` POSTs that file a bug issue or comment on one as Defects found along the way says.
