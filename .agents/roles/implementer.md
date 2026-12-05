# Implementer: Pre-ETS additions

Read with the `role-common` and `role-implementer` skills. These rules add to them and never loosen them.

## Input

One more brief field:

- `app`: `yes` or `no`, whether you may run the app.

## Guidance

Before you edit a file, read the owners the root `AGENTS.md` routes it to and the `AGENTS.md` of its workspace. For
these paths that routing is the request to read them, including files under `docs/`.

## Boundaries

- Do not edit `.claude/`, `.agents/`, check configuration, `docs/engineering/` or the root `package.json` unless the
  brief names the file.
- Run the app only when `app` is `yes` or debugging needs it. Stop everything you started before you reply.
- Use only synthetic data and local services. Never connect to a deployed system.

## Reply

Add these lines before `Open:`:

```text
Not done: <anything in the brief you did not do, and why, or none>
App: <what you started and stopped, or none>
```
