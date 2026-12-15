# Fallow during development

This guide is for people. Agents follow the [Complexity and Fallow](../../AGENTS.md#complexity-and-fallow) and
[module boundaries](../../AGENTS.md#module-boundaries) rules in the root agent guidance, its
[no check suppressions](../../AGENTS.md#no-check-suppressions) rule, and each workspace's `AGENTS.md`. The Fallow
configuration files hold the settings and the reasons for their exceptions. When this guide and those disagree, they
win.

[Fallow](https://github.com/fallow-rs/fallow) is a static analyzer for TypeScript and JavaScript projects. Pre-ETS uses
it for the structural questions that the type checker and lint do not answer: whether code is still used, whether
imports follow the intended architecture, and whether a function has grown too complex to change safely.

## What Fallow checks

- **Dead code and dependencies.** Exports, files and package dependencies that nothing reachable uses. Code that
  agents add and later abandon is otherwise easy to miss, because it still compiles and its tests still pass.
- **Architecture.** Import cycles, and imports that cross a boundary zone in a direction the zone map forbids.
- **Health.** Functions whose cyclomatic or cognitive complexity, or whose CRAP score (complexity weighed against test
  coverage), passes a ceiling.
- **Duplication.** Code that repeats the same structure, even with renamed identifiers or changed literals. A full
  duplication report is advice; only clones in changed files count against a change.

A separate, opt-in similar-code review finds functions that may do the same thing in different words. It needs a local
model that a person installs, and its candidates are prompts for a closer look, not findings: two functions can score
as similar and still behave differently.

Fallow analyzes each workspace with that workspace's own configuration, and the repository root separately, so a
finding always belongs to one scope. The root and workspace configurations extend one shared file, which keeps the
ceilings the same everywhere and records each authorized exception with its reason.

## Why the zones exist

A zone is a set of files with a list of the zones they may import. The zones make an architecture decision checkable,
so a change that breaks it fails a check instead of waiting for a reviewer to notice.

- **The Next app** uses Fallow's Bulletproof preset, which sorts the code into app routes, features, server code and
  shared code, and lets dependencies point only from the app towards shared code. Its zones for shared UI and server
  code stay configured while those folders are deliberately empty, so they are ready when real code arrives. The
  [frontend guidance](../../packages/frontend/AGENTS.md) owns the feature layout.
- **frontend-services** uses its own layered zones rather than a preset, because its shape is not a web app's: a host
  adapter for Next calls the runtime, the runtime calls the services, and the services read only their settings and a
  few shared helpers. A service that reaches back up to the Next adapter or the runtime would tie business code to the
  framework, and the zones refuse it. The [frontend-services guidance](../../packages/frontend-services/AGENTS.md) owns the module layout.
- In both, every source file must belong to a zone, apart from the few files Next requires at the root of the source
  folder, so a new file cannot quietly sit outside the map.
- **The backend, the domain package and the repository root** have no zones. Their guidance names what they must not
  import, and Fallow still reports cycles, dead code and complexity there.

Some boundaries cannot be written as zones, such as which package may import `next/server` or which modules may read
process configuration. ESLint enforces those, and each rule's reason sits in the ESLint configuration beside it.

### Zones and the module boundary rule

Zones work at the level of folders, not of individual modules. A preset lets any file in a zone import any other file
in the same zone, and the frontend-services zones do not see one service importing another service's private child.
So an import can pass Fallow and still break the repository's
[module boundaries](../../AGENTS.md#module-boundaries), which [Coding conventions](coding-conventions.md#module-boundaries)
explains. Fallow is a floor for the architecture, not its definition. When the tool and an established boundary
disagree, the layout stays, and changing the configuration or moving files is a decision for a person.

## Why complexity is fixed by changing the representation

A complexity ceiling can always be met by moving branches into small single-use helpers. Each function then scores
lower, but every branch is still there, and the reader now has to assemble one decision from several places. The
metric improves while the code gets harder to read.

The repository asks for the opposite: find a shape of the data that removes the branches. Untrusted input described as
a Schema replaces a chain of type checks; a lookup object or a switch on a literal union replaces a ladder of
conditions; one boolean expression replaces a list of equal comparisons. A helper is worth extracting when it names a
reusable idea or has a second caller. The root agent guidance's
[Complexity and Fallow](../../AGENTS.md#complexity-and-fallow) states the rule.

CI and check tooling under `scripts/` is the one place where the CRAP score is off. That tooling is verified once and
recorded in its pull request rather than given durable tests, so a score that weighs complexity against coverage would
fail it for having no tests at all. The other ceilings still apply there.

## How to read a finding

- **Introduced or inherited.** The changed-files audit compares a change with its base and fails only on findings the
  change introduced; it reports inherited ones without failing. A finding that appears in a whole-scope run but not in
  the audit was already there, or sits outside the changed files. The agent guidance has the agent fix what its change
  introduced and report what it inherited, so a task does not grow into a clean-up of unrelated code.
- **Unused code.** In the Next app, production code counts as used only when Next's own entry points (routes,
  layouts, the proxy and instrumentation) reach it. A unit test or a BDD fixture does not keep production code alive,
  because shipping code that only a test calls is the kind of drift the check exists to find. When type information is
  partial, Fallow keeps the finding rather than dropping it, so an uncertain result is never evidence that code can be
  deleted.
- **Boundary findings.** A boundary violation names the importing file, its zone and the zone it may not import. A
  coverage finding names a file that belongs to no zone in a workspace where every file must have one. Both point at a
  design question: where the code belongs, not how to make the import pass.
- **A finding that looks wrong.** A false positive or a legitimate exception goes to a person with the conflict
  explained. The repository does not let agents suppress a finding, lower a threshold or add an ignore entry, because a
  check that the code under review can switch off no longer checks it. The authorized exceptions in the configuration
  were each decided by a person and carry their reason.
