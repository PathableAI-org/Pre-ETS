# Models and effort

Read this when you start a role as a `general-purpose` fallback, or when a result shows a role missed: a checker
failure, a blocking finding or failed claim in implementer code, or a failed subagent run.

## Roles

This table is the one place a role's model and effort are set. The agent definitions carry them in their frontmatter;
change a row and its definition together.

| Role                                                 | Model                                                                     | Effort   | Steps up                                                                      |
| ---------------------------------------------------- | ------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------- |
| Lead                                                 | `claude-opus-5-5`                                                         | `medium` | No; a person sets it                                                          |
| Implementer                                          | `sonnet` (`claude-sonnet-5-5`)                                            | `low`    | On a [failed round](#which-roles-step-up), effort only: `medium`, then `high` |
| Checker                                              | `sonnet` (`claude-sonnet-5-5`)                                            | `medium` | After a [failed run](#which-roles-step-up), once, to `high`                   |
| Code, scope, security, architecture and UX reviewers | `opus` (`claude-opus-5-5`)                                                | `high`   | No; [fixed](#which-roles-step-up)                                             |
| Verifier                                             | `opus` (`claude-opus-5-5`)                                                | `medium` | After a [failed run](#which-roles-step-up), to `high`                         |
| Lookups                                              | `claude-haiku-5-5`, or `claude-sonnet-5-5` when the lookup needs judgment | `low`    | No                                                                            |
| Drift review, guidance retrospective                 | `claude-opus-5-5`                                                         | `high`   | No                                                                            |

Set effort explicitly. `claude-opus-5-5` defaults to `medium`. A person starts the lead session at its row:
`claude --model claude-opus-5-5 --effort medium`, or the model and effort pickers in the app.
`CLAUDE_CODE_EFFORT_LEVEL` overrides session, skill and subagent effort; it must not be set in a lead session's shell.

## Stepping up

Raise a role that starts low only when a result shows it needs more. First ask why the result missed, because the
answer decides what to change:

| Cause               | What it looks like                                                                                   | What you change                      |
| ------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------ |
| The brief was wrong | Missing context, an unclear task, the wrong files named, the build left out                          | The brief; the model and effort stay |
| It did too little   | Skipped a file, skipped the build, stopped early, ignored a rule the brief stated                    | Effort, one step                     |
| It knew too little  | The wrong approach, a misunderstanding of the system, the same mistake again after effort was raised | You take the task back               |

For the implementer there is no model step. Rewrite a brief that was wrong, raise effort for too little, and end the
ladder for too little knowledge.

## Which roles step up

- **The implementer** steps up on a failed round: a blocking finding or a failed claim in code it wrote, or the same
  checker failure surviving two of its fixes, which moves it on its next run in the same round. A different finding in
  each round, or a checker failure it fixes, is ordinary work and does not count.
- **The checker** steps up after a failed run: the subagent errors, returns no usable report, or reports a check it did
  not run. A failing check is a result about the code, not a failed run. It steps up once, to `high`, on the next
  checker you start.
- **The verifier** steps up after a failed run: the subagent errors, returns no reply, or returns one you cannot use. A
  failing claim, or a head that does not build, is a result about the code, not a failed run.
- **The reviewers** (code, scope, security, architecture and UX) never change. A reviewer run that errors is rerun at
  the same setting.

## The ladder

For the implementer, within the three rounds before the [stop point](SKILL.md#stop-points). Each step-up moves it one
rung, so it can reach the ceiling before review round 3:

1. **First rung:** its row, `sonnet` at `low`.
2. **Second rung:** `sonnet` at `medium`.
3. **Third rung:** `sonnet` at `high`, the ceiling.
4. **Past the ceiling:** you take the task back, and the [stop points](SKILL.md#stop-points) apply.

The checker and the verifier take their one step on the next run of the same round. Never step a role down within a
task.

Set a step with the Agent tool's `model` and `effort` parameters, which override the definition for that run. This
section allows those parameters, and only for the roles and steps above. Write each step in your round summary and in
the [Evidence section](pull-request.md#evidence-section), for example
`Step-up: implementer, round 2, did too little (skipped a file the brief named), sonnet/low → sonnet/medium`.
