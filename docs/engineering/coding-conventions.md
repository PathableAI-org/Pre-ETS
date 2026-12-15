# Coding conventions

This guide is for people. Agents follow the [coding rules](../../AGENTS.md#coding-rules) in the root agent guidance
and each workspace's `AGENTS.md`. When this guide and those disagree, they win.

Pre-ETS is written mostly by agents and reviewed by people. The coding conventions exist so that code written in many
separate sessions still reads as one codebase, and so that the decisions a reader needs are visible in the types and
the file layout rather than held in someone's head. Most of them are checked by a tool. The few that no tool can check
are written down in the agent guidance, and the code reviewer reads the diff against them, as its
[Pre-ETS addendum](../../.agents/roles/code-reviewer.md) sets.

## Optional properties

TypeScript's `exactOptionalPropertyTypes` setting makes a property that may be absent different from one that may
hold `undefined`. With it on, the obvious way to pass a value that might be undefined is rejected, and the usual
workaround is a conditional spread or a branch that builds two object shapes. Both hide a simple fact, "this value
might be missing", behind control flow, and both multiply as the value is passed from function to function.

The convention instead types an optional property the repository owns as accepting `undefined`, so a possibly
undefined value passes straight through. The type then says what the code means, and lint rejects the spread so the
workaround does not creep back. A third-party type that refuses `undefined` is the one exception, and the code says why
beside it. The [coding rules](../../AGENTS.md#coding-rules) state the idiom.

## Inferred local types

An annotation on every intermediate value repeats what the compiler already knows, and it can drift: a stale
annotation widens a type or hides a change that inference would have carried through. Exported signatures are
different. They are the contract another module relies on, and an annotation there makes a change to that contract a
visible edit rather than a side effect of changing the body. So local values are inferred, and exports and values
whose inferred type would be wrong are annotated.

## Module boundaries

A module is a public entry file that owns a folder of private children. Only the parent imports its children; every
other module and every external test goes through the parent. The rule applies again inside each child, so the layout
on disk is the dependency structure.

This gives each module one place where its public surface is decided. A reader learns what a module offers from one
file, a refactor inside it cannot break a caller that never saw its children, and a test written against the public
entry keeps passing when the private files are reorganized. A capability is re-exported through the parent only when
a current consumer needs it, so the public surface grows with real use.

Two further rules keep the module tree small:

- **Search before adding.** Agents working in separate sessions do not see each other's helpers, so the easiest
  mistake is a second copy of a constant, a cookie name or a host check that already exists. Copies drift apart, and a
  fix lands in one of them. Searching the owning workspace, and the package that shares code with it, before adding
  anything keeps one owner for each concept.
- **No speculative modules.** A provider, service contract or module written for a future integration has no caller
  to show whether its shape is right, and it costs reading and maintenance until that day, which may never come. A
  module is built when actual behavior needs it.

Fallow checks import directions between zones, but it does not see this rule: a module that imports a sibling's child
can pass Fallow. That is why the rule is written in the agent guidance and checked in review rather than left to the
tool. [Fallow during development](fallow.md#zones-and-the-module-boundary-rule) explains the gap. The
[module boundaries](../../AGENTS.md#module-boundaries) state the rule, and each workspace's `AGENTS.md` names its own
public entries and what it must not import.
