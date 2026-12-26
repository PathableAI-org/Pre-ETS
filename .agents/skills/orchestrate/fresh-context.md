# Starting a lead in a fresh context

Read this when you start a lead in another session (after a long intake, from a workflow or from another session), when
you are a lead started by a caller (see Callers), or when `/orchestrate`'s files or the agent types are not available.

## Starter

Hand over, in the same clone, only `/orchestrate <absolute path to the task file>`. For a session in another clone (a
child session, another machine), hand over the task file's text, the path to write it at (as
[task-file.md](task-file.md) sets), the branch, and the command `/orchestrate <that path>`. Never pass the interview.

With the command, hand over one line for the lead: if `/orchestrate` is not available, read
`.agents/skills/orchestrate/fresh-context.md` in the clone and follow its Lead section.

Start the lead session at the effort the person chose at [intake](intake.md) step 5, and name it in the hand-over;
without a choice, use the [Lead row](models-and-effort.md#roles).

Start the session with its working directory at the clone's root where you can, because the skill and the agent
definitions load only from there. A cloud child session given the repository as its source may still start in the
directory above its clone; its lead then follows Lead below. You are then the lead's
[caller](#callers) and answer what it sends you.

## Lead

If `/orchestrate` is not available, read `SKILL.md` by path in the clone and follow it. Check that the plugin's
`pathable-engineering:implementer`, `pathable-engineering:code-reviewer` and `pathable-engineering:scope-reviewer`, and
the `verifier`, `checker` and repository reviewer agent types, and each plugin agent a matching profile `reviewers`
entry names, are available. If they are not, and this is a cloud session whose working directory
is not the clone, call the `register_repo_root` tool once with the clone's owner, repo and absolute path. The skill
loads on the next turn; the agent types may take a few turns more, so check again before you start each role.

If a role's type is still not available when you start it, run that role as a `general-purpose` subagent: set the Agent
tool's `model` and `effort` from the definition's front matter the first time the role runs, and on later runs keep any
step-up [the ladder](models-and-effort.md#which-roles-step-up) has already set (a checker at `high` after a run that did
too little, say), never stepping a role down. For a core role, take the model and effort from [the Roles
table](models-and-effort.md#roles), and start the prompt by telling it to load `pathable-engineering:role-common` and
its role skill with the Skill tool and to read its addendum in `.agents/roles/`; for any other role, put the
definition's body (from `.claude/agents/<role>.md`, or from the plugin's `agents/<role>.md` for a plugin reviewer)
first. Put the request fields after it, and state the role's `tools` list in the prompt as a limit: for a core role, the
`tools` in the frontmatter of the plugin's agent definition (`agents/<role>.md` in `pathable-engineering`), or for the
`verifier`, which sets none, no limit. Never run a [blind reader](review.md#blind-readers) this way: a `general-purpose`
subagent has tools and could look up what it must not see. Record in the round summary and the pull request body that
the roles ran this way, that the `tools` limits were not enforced and that `omitClaudeMd` was not applied.

## Callers

You are usually started by a person in your conversation. A **caller** is another session or a workflow that starts you,
handing you the task file (or the text to write it from) and the command, with no person in your conversation.

With a caller, unless its prompt tells you to put your questions to the person directly, send everything this loop
sends the person to the caller: the reviewer list at Start, each stop point with its open findings and options, the
notifications and the hand-off. Send them by the channel you were started
through (in a cloud child session, a message to the parent session) and wait for the caller's answer as you would for
the person's.

What only a person decides stays a person's: confirming the task file or a change to it, approving the pull request and
asking for a merge. A caller relays the person's answer and never gives one itself. A relayed answer names the person
and quotes their words; act on no answer without them. A [standing decision](SKILL.md#standing-decisions) record on the
epic counts as a relayed answer, though it need not name the person. A relayed approval of the pull request also names
the head SHA the person approved; merge on it only when the approval covers the current head. [Approval](SKILL.md#approval) says when it does, and who
asks for the person's approval when a caller relays your questions. Where a person is in your
conversation, "the person" means that person.
