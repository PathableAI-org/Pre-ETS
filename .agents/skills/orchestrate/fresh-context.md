# Starting a lead in a fresh context

Read this when you start a lead in another session (after a long intake, from a workflow or from another session), or
when you are a lead and `/orchestrate`'s files or the agent types are not available.

## Starter

Hand over, in the same clone, only `/orchestrate <absolute path to the task file>`. For a session in another clone (a
child session, another machine), hand over the task file's text, the path to write it at (as
[task-file.md](task-file.md) sets), the branch, and the command `/orchestrate <that path>`. Never pass the interview.

With the command, hand over one line for the lead: if `/orchestrate` is not available, read
`.agents/skills/orchestrate/fresh-context.md` in the clone and follow its Lead section.

Start the session with its working directory at the clone's root where you can, because the skill and the agent
definitions load only from there. A cloud child session given the repository as its source may still start in the
directory above its clone; its lead then follows Lead below. You are then the lead's
[caller](../../../docs/engineering/orchestration.md#callers) and answer what it sends you.

## Lead

If `/orchestrate` is not available, read `SKILL.md` by path in the clone and follow it. Check that the `implementer`,
`checker` and reviewer agent types are available. If they are not, and this is a cloud session whose working directory
is not the clone, call the `register_repo_root` tool once with the clone's owner, repo and absolute path. The skill
loads on the next turn; the agent types may take a few turns more, so check again before you start each role.

If a role's type is still not available when you start it, run that role as a `general-purpose` subagent: set the Agent
tool's `model` and `effort` from the definition's front matter the first time the role runs, and on later runs keep any
step-up [the ladder](../../../docs/engineering/orchestration.md#which-roles-step-up) has already set (a checker at
`high` after a failed run, say), never stepping a role down. Put the definition's body (from
`.claude/agents/<role>.md`) first in the prompt and the request fields after it, and state its `tools` list in the
prompt as a limit. Record in the round summary and the pull request body that the roles ran this way, that the `tools`
limits were not enforced and that `omitClaudeMd` was not applied.
