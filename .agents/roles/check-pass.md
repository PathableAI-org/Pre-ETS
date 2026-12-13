# Checker: Pre-ETS additions

Read with the `role-common` and `role-checker` skills. These rules add to them and never loosen them. In Pre-ETS the
lead runs the check step itself; you run only the check-report pass that the orchestrate skill's
[Check report for the verifier](../skills/orchestrate/verification.md#check-report-for-the-verifier) sets, whose
`checks` field is one `pnpm check:task` command.

## Reply

Add this line after the `Checks:` list, before `Red on base:`, so each check `pnpm check:task` chose shows in your reply by name:

```text
check:task report: <the block `pnpm check:task` printed, from its `Tree:` line to its last line, quoted word for word>
```
