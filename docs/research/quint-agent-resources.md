# Quint for agent-driven specification: resources and practices

Research snapshot taken 2026-12-02 by four parallel research agents: official documentation, the GitHub
ecosystem, production use, and agent skills. Every claim below names its source. **[Inferred]** marks
reasoning beyond what a source says. Quint is changing quickly (four releases in the last three months), so
check versions before relying on any flag named here.

## 1. Where things live

| What                  | Where                                                                     | Notes                                                                                                                         |
| --------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Language and CLI      | [quint-co/quint](https://github.com/quint-co/quint)                       | Moved from `informalsystems/quint`, which redirects. Apache-2.0. Latest release **v0.35.0, 2026-11-27**.                      |
| Documentation         | [quint.sh/docs](https://quint.sh/docs)                                    | `quint-lang.org` returns 301 to `quint.sh`.                                                                                   |
| Docs index for agents | [quint.sh/llms.txt](https://quint.sh/llms.txt)                            | A link index only. `llms-full.txt` returns 404.                                                                               |
| npm package           | `@informalsystems/quint`                                                  | Also brew and Nix. `quint verify` needs **JDK 21+** (Apalache 0.62+).                                                         |
| Language server       | `@informalsystems/quint-language-server`, VS Code `informal.quint-vscode` | Emacs: community [ghoseb/quint-ts-mode](https://github.com/ghoseb/quint-ts-mode); the repo also ships `editor-plugins/emacs`. |
| Changelog             | [CHANGELOG.md](https://github.com/quint-co/quint/blob/main/CHANGELOG.md)  | Read before upgrading; flags change between minor versions.                                                                   |
| Example specs         | [examples/](https://github.com/quint-co/quint/tree/main/examples)         | A generated dashboard shows which examples parse, typecheck, test and verify.                                                 |
| Cheatsheet            | [quint-cheatsheet.pdf](https://quint.sh/quint-cheatsheet.pdf)             | Not read by the research agents.                                                                                              |

Recent changes that matter for agents (from the changelog):

| Version | Date       | Change                                                                                                                                                                   |
| ------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| v0.35.0 | 2026-11-27 | Veil backend: Lean proofs, inductive proofs, invariant synthesis. `quint-verification` skill. Failure reasons in `--out` JSON.                                           |
| v0.34.0 | 2026-11-22 | First-class `invariant` and `observation` definitions. `--witnesses` deprecated. `--invariant(s)` now replace the declared set. `quint test` fails when no test matches. |
| v0.33.0 | 2026-09-28 | `and`/`or` no longer accept assignments in actions (use `all`/`any`). Apalache 0.62 needs Java 21+.                                                                      |
| v0.31.0 | 2026-02-27 | TLC backend. Rust backend becomes the default for `run`/`test` (the CLI page still says TypeScript; pass `--backend` explicitly).                                        |

## 2. Agent tooling

### Install as-is: official Quint skills

[quint-co/quint/skills](https://github.com/quint-co/quint/tree/main/skills), plugin `quint@quint` v0.1.0. These are
maintained alongside the language and are the most authoritative agent material. Install with either:

- `/plugin marketplace add quint-co/quint`, then `/plugin install quint@quint`
- `gh skill install quint-co/quint --all --pin main`

The three skills:

- **`quint-lang`** is the language and CLI reference. Its guidelines are `cli.md`, `operators.md`, `simulations.md`,
  `tests.md`, `constraints.md`, `choreo.md` and `patterns.md` (14 patterns). It is the de facto style guide; the
  repository has no other.
- **`quint-modeling`** chooses a route by starting point (from nothing, from requirements, from code, from TLA+, or
  review), then follows seven steps:
  1. Separate concerns and state assumptions.
  2. Sketch the state types and get them approved.
  3. Write pure guard and update functions.
  4. Write guarded actions.
  5. Write witnesses, then invariants.
  6. Compose `step` and simulate.
  7. Self-review, and hand off with a covers / does-not-cover note.

  [`from-requirements.md`](https://github.com/quint-co/quint/tree/main/skills/quint-modeling) is the guideline closest
  to our workflow: an intake table mapping each requirement quote to an entity, operation, property and step; scoring
  properties High/Medium/Low; asking about gaps rather than guessing; and handing off a coverage map back to the
  requirements. [`review.md`](https://github.com/quint-co/quint/blob/main/skills/quint-modeling/guidelines/review.md)
  is a spec-review checklist suited to a reviewer agent.
- **`quint-verification`** plans checks per property, choosing among simulation, Apalache, TLC and Veil/Lean.

Known drift: the skills still use `--witnesses` and `// @invariant` comments, which v0.34 replaced with `invariant`
and `observation` definitions. Where the skills and the CLI manual disagree, follow the manual and the changelog.
The skills also lean toward distributed consensus protocols: Choreo by default, and a Tendermint example. They have
nothing on TypeScript, model-based testing (MBT) or literate specs.

### Adapt, don't install

- **[quint-co/quint-llm-kit](https://github.com/quint-co/quint-llm-kit)**, labelled internal and use at your own risk.
  Worth taking:
  - `quint-execute-spec`: research, plan, then implement against a spec with Quint checks as gates. **Never edit the
    spec to make a check pass.**
  - The `mbt-validator` agent: one transition at a time, and "fix the implementation, not the tests".
  - The `quint-kb` MCP server: search over docs, patterns and templates.
  - The LSP-to-MCP bridge.

  Skip the Docker environment and the Rust-only MBT scaffolding.
- **[jpablo/vibe-verify](https://github.com/jpablo/vibe-verify)**, `plugin/skills/quint/SKILL.md`. It has a clear
  section on _when_ to model (concurrent, distributed, protocol-shaped or lifecycle-heavy code) and when not to, and
  an honesty table for what `run`, `test` and `verify` each establish.
- **[arnaudgelas/quint-spec-skills](https://github.com/arnaudgelas/quint-spec-skills)**: CI that checks every snippet
  in a skill against the real CLI. That's a good guard against the version drift described above.

### Skip

- zmanian/quint-spec-skill, renanliberato/agent-tools and mouriya-s-lab/SSoT: narrow, low quality, or idiosyncratic.
- dpdanpittman/mcp-server-quint: PolyForm Noncommercial licence, and running the CLI through Bash is simpler.
- Mimosa-Grove/quint-corpus and quint-audit: AGPL-3.0, so don't copy from them.

### Quint Studio (already installed here)

- **Product:** a closed desktop app with a local MCP server ([product](https://quint.sh/product),
  [open beta](https://quint.sh/posts/open-beta)). It splits a codebase into components, models them from the code,
  triages violations, and maps which behaviours tests cover.
- **The installed skill** (`.claude/skills/quint-studio/`) is a thorough operating manual for Studio's MCP: read
  order, run lifecycle, triage verdicts, branch review and troubleshooting.
- **The plugin** adds a status line and the `/quint` dashboard. It has no Quint language knowledge of its own.
- **Neither one** helps an agent write a spec by hand from requirements, use the CLI, write literate specs, do
  trace-replay MBT, or trace properties to requirement IDs.

## 3. Practices for agents writing Quint

Consolidated from the official skills, the docs, and the posts in §6.

**Process**

1. **Agree the types before writing logic.** Have the person approve a scaffold of types only, then add `init` and one
   action at a time.
2. **Typecheck and simulate after every addition:** `quint typecheck`, then `quint run`. Iterate with `run`; use
   `verify` only when the person asks for model checking.
3. **The LLM translates; a person designs and validates.** Humans read the generated properties
   ([llm_era](https://quint.sh/posts/llm_era), [cognitive_debt](https://quint.sh/posts/cognitive_debt)). Writing the
   invariants is the bottleneck, not translating code into Quint
   ([ZKsync](https://protocols-made-fun.com/zksync-governance.html)).
4. **The spec is the ground truth.** Change and re-check the spec before changing code, and never edit the spec to
   fit broken code.
5. **Report results honestly.** A clean simulation reads "no counterexample in N samples, max-steps M, seed S".
   Apalache's `verify` is bounded by `--max-steps` (default 10). Never write "proved" for either.

**Structure**

6. **Thin guarded actions.** Write each operation as a `pure def` guard plus a `pure def` update, and keep the action
   to `all { guard, state' = update(state) }`. A failed guard disables the action. Never add a catch-all "unchanged"
   fallback branch.
7. **Assign every `var` in every action** (`x' = x` when it doesn't change); a missing assignment silently stalls the
   step. Fill every map in `init` with `mapBy`, because `.get()` on a missing key is undefined. Import `basicSpells`
   for `Option`.
8. **Use sum types, never strings, for lifecycle states.** Group each entity's state into an `Id -> Record` map.
9. **Keep check-then-act as separate actions** when the order of events is the risk; fusing them hides races
   ([from-code.md](https://github.com/quint-co/quint/tree/main/skills/quint-modeling)). This rule matters most for
   our session protocols.
10. **Model the platform as well as our code.** Expiry, concurrent requests, Redis, the identity provider and the
    browser are nondeterministic actions in `step`
    ([racecondition](https://quint.sh/posts/racecondition)).
11. **Bind constants in a concrete instance module** and pass `--main`; otherwise the run fails with QNT500. Put tests
    in `<name>_test.qnt`. Naming: invariants end in `Inv`, tests in `Test`.
12. **Keep domains small**: two or three of each entity, plus capped counters.

**Checks**

13. **Write `observation`s alongside `invariant`s.** An observation that no trace reaches means an action is dead, and
    an invariant can pass vacuously. Both an unreached observation and an initial state that already satisfies one
    are findings. Use `--observation X` to make an unreached target fail.
14. **`assume` is not enforced.** Check an assumption with a `run` test.
15. **`quint run` does not detect deadlocks.** A trace shorter than `--max-steps` is the only hint.
16. **Random simulation misses states even in small models.** Konnov measured about 85–90% state coverage on
    three-participant two-phase commit, and 3% on FPaxos after 100,000 walks
    ([random-walks](https://protocols-made-fun.com/random-walks.html)). For small session models, prefer
    `verify --backend tlc`, which is exhaustive on finite state spaces. TLC is also required for temporal properties.
17. **Known CLI hazards:** `run` output can be truncated on a slow pipe
    ([#2036](https://github.com/quint-co/quint/issues/2036)); `/` and `%` disagree across backends for negative
    operands ([#2070](https://github.com/quint-co/quint/issues/2070)); `and{}` versus `all{}` in actions raises QNT200
    ([#2066](https://github.com/quint-co/quint/issues/2066)).

## 4. Connecting specs to TypeScript code

**How model-based testing works** ([docs](https://quint.sh/docs/model-based-testing)):

1. Generate traces with `quint run spec.qnt --mbt --n-traces=N --out-itf=out_{seq}.itf.json`. Each state records
   `mbt::actionTaken` and `mbt::nondetPicks`.
2. A driver switches on the action taken and calls the matching implementation function.
3. After each step, it checks that the states match, that the implementation errors exactly where the trace does,
   and that the invariants hold.

Pitfall: mismatched action names, or a missing `init` case, silently skip behaviour. MBT traces come only from
`quint run`; `quint test` can't produce them ([#1842](https://github.com/quint-co/quint/issues/1842)).

**Official library:** [Quint Connect](https://github.com/quint-co/quint-connect) is **Rust only**. Its design keeps
AI out of the CI loop: an AI writes the driver once, a person reviews it, and CI runs deterministically
([post](https://quint.sh/posts/quint_connect)).

**TypeScript options (all community):**

| Option                                                                                | Fit                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [@firfi/quint-connect](https://github.com/dearlordylord/quint-connect-ts) (npm 2.1.1) | Best fit. Typed `defineDriver`, `stateCheck`, Vitest `quintTest`, and an Effect API with an `@effect/vitest` helper, `quintIt`. Ships its own skills: setup, debug, ITF decoding. Caveats: Quint `int` becomes `bigint`; the TypeScript backend reports the wrong `actionTaken` unless `step` is `any {…}`; Node 22+ and ESM; the `effect4` tag pins `effect` 4.1.4 while this repo uses 4.1.7 **[Inferred: peer conflict]**. The plain API has no Effect peer. |
| [ArchAstro/quint-refinements](https://github.com/ArchAstro/quint-refinements)         | Generates typed adapters (including TypeScript) and checks every guard and next-state assignment. An alternative to trace replay.                                                                                                                                                                                                                                                                                                                               |
| [midspiral/lemmascript-quint](https://github.com/midspiral/lemmascript-quint)         | Experimental TypeScript bridge. Its example project (§7) is the strongest TypeScript lease and lifecycle example.                                                                                                                                                                                                                                                                                                                                               |

**A lighter alternative** ([Neutron](https://quint.sh/posts/neutron-mbt)): drive the _existing_ TypeScript
integration tests from model traces and check postconditions after each step, rather than mirroring the full state.
The model stays light and the harness reuses tests you already have.

**Where it fits in our evidence model [Inferred]:** trace replay against modules is _implementation_ evidence under
[verification principles](../engineering/verification-principles.md). It becomes conformance evidence only when the
driver acts at the product boundary (HTTP and accessible UI).

## 5. Literate specs

- **Mechanism** ([docs](https://quint.sh/docs/literate)): Markdown with fenced `quint` blocks whose header names a
  target file and uses `+=` to append; [`lmt`](https://github.com/driusan/lmt) (Go) extracts the files; then run
  `quint test`.
- **Guidance:** the docs give none on style, and no skill covers literate specs.
- **Closest practice:** `quint-modeling`'s handoff note (what the spec covers, what it doesn't, when to update it)
  plus a map from spec to source files.
- **Open decisions for this repository:**
  - Whether to commit the generated `.qnt` files.
  - `lmt` (adds Go) or a small Node extractor.
  - Keeping specs out of `docs/requirements`, whose README forbids structural validators.

## 6. Evidence from real use

Nearly all of these accounts are written by the Quint team, which sells Quint. The independent sources are Turso,
Konnov, Thoughtworks, the Stack Overflow podcast and Hacker News. **No public case applies Quint to a web
application's authentication, sessions or record lifecycle in production.** We would be early adopters for this
domain.

| Case                                                                                                             | What was modelled                                                      | Link to code                                           | Result                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [OpenHands runtime race](https://quint.sh/posts/racecondition) (2026)                                            | Runtime API and Kubernetes reconciliation; invariant `noDuplicatePods` | Design checks of candidate fixes                       | Rejected two plausible AI-drafted fixes. One was merged anyway and failed in production. The combined fix held.                                                                                                               |
| [Turso and SQLite](https://turso.tech/blog/how-we-used-quint-to-find-over-10-bugs-in-sqlite) (2026, independent) | One documented C API contract at a time                                | Traces translated into small C programs                | 11 SQLite bugs plus one documentation mismatch, fixed upstream.                                                                                                                                                               |
| [Malachite, Fast Tendermint](https://quint.sh/posts/llm_era) (2025)                                              | Protocol change applied to an existing spec                            | AI-written MBT glue, run in CI                         | Two design bugs found in an afternoon of spec validation. About 2 days for the spec and 1 week for code, against an estimate of months.                                                                                       |
| [Emerald](https://quint.sh/posts/quint_connect_emerald) (2026)                                                   | Application layer only; consensus and execution left out               | Quint Connect, state compared at every step            | About 80% coverage in under one person-week. Found a memory leak. Conformance was judged worth more than bug-finding.                                                                                                         |
| [Neutron migration](https://quint.sh/posts/neutron-mbt) (2024)                                                   | 5 actions, 3 users, only the paths that move funds                     | Traces drove existing **TypeScript** integration tests | Found a rewards-accounting bug, which led to a redesign.                                                                                                                                                                      |
| [ZKsync governance](https://protocols-made-fun.com/zksync-governance.html) (2024)                                | More than 50 invariants, legal clauses written as invariants           | Design only                                            | All five violations were imprecise invariants. Writing the invariants was the bottleneck.                                                                                                                                     |
| [Konnov, ZooKeeper](https://protocols-made-fun.com/zookeeper-testing.html) (2026, TLA+, independent)             | Spec extracted from code by agents                                     | Harness                                                | About 2 months and $80 of AI spend. Agents slipped workarounds into the spec, and the author found the result hard to understand. One-shot prompting failed; a fixed architecture in AGENTS.md plus an iterative loop worked. |
| [Account lifecycle toy](https://steveslab.substack.com/p/using-quint-to-harden-your-specifications) (2025)       | Sign-up, approval, tokens, promotion and demotion                      | None                                                   | A bootstrap deadlock and an irreversible demotion. The closest public example to our domain.                                                                                                                                  |

**Lessons that transfer** (drawn from the sources; anything beyond them is marked):

1. **Model one contract or flow at a time,** and treat the database and identity provider as assumed behaviour
   (Turso, Emerald, Neutron, Interchain Security).
2. **The payoff is in interleavings** (OpenHands, Turso). Session refresh racing logout has the same shape
   **[Inferred]**.
3. **Use the model to check fixes, not only designs** (OpenHands).
4. **People own the properties, and AI translates** (Malachite, Konnov, the podcast: if AI writes the spec, "a proof of
   what?").
5. **Write witnesses as well as invariants, and check the initial states** (cognitive_debt, the account toy).
6. **Without a link to the code, expect drift.** It was the top complaint on Hacker News and the podcast. Keep AI out
   of the CI loop, and turn minimised failing traces into regression runs (Emerald).
7. **Budget for spurious violations and for the work of writing invariants** (ZKsync, MonadBFT). One Hacker News user
   spent 10–20 times the tokens on validating the spec that they spent generating code.

**Comparisons:**

- [Thoughtworks Radar](https://www.thoughtworks.com/radar/languages-and-frameworks/quint) (Assess, November 2026)
  calls Quint versus TLA+ a close call, and says Quint is easier to review "especially when agents write the
  specification".
- [Kleppmann](https://martin.kleppmann.com/2025/12/08/ai-formal-verification.html) argues AI makes proofs cheaper and
  moves the hard part to writing the spec.

## 7. Examples to study

1. [quint-co/quint `skills/`](https://github.com/quint-co/quint/tree/main/skills): the workflow, style and review
   checklist.
2. [examples/classic/distributed/TwoPhaseCommit](https://github.com/quint-co/quint/tree/main/examples/classic/distributed/TwoPhaseCommit):
   small and complete, with tests, `verify` and a Lean proof.
3. [midspiral/baton-lemmascript](https://github.com/midspiral/baton-lemmascript): leases, fencing tokens and
   lifecycle invariants with witnesses, plus MBT against asynchronous TypeScript. The closest to our session
   problems.
4. [zntrio/solid `spec/`](https://github.com/zntrio/solid): OAuth/OIDC flows written in Quint.
5. [circlefin/malachite `specs/consensus/quint`](https://github.com/circlefin/malachite/tree/main/specs/consensus/quint):
   module layout, `*Test.qnt` files, a Makefile, a CI workflow (`npm i -g @informalsystems/quint`, typecheck and test
   over every spec) and a separate MBT workflow.
6. [examples/cosmos/lightclient](https://github.com/quint-co/quint/tree/main/examples/cosmos/lightclient): validity
   bounded by a trusting period, an analogue for session expiry **[Inferred]**.
7. [examples/solidity/SimpleAuction](https://github.com/quint-co/quint/tree/main/examples/solidity): a record
   lifecycle with authorisation and tests.
8. [quint-co/quint-sandbox `SimpleBank`](https://github.com/quint-co/quint-sandbox): the smallest hand-written MBT
   pattern.

There is no official GitHub Action. Projects install from npm with `actions/setup-node`.

## 8. What Pre-ETS still needs

These gaps are not covered by any published skill:

1. **Tracing properties to requirements.**
   - A comment convention that ties each invariant, observation and `run` to `PREETS-*` IDs.
   - A coverage map that requirements review can consume.
2. **CLI conventions for this repository.**
   - Pin `@informalsystems/quint` as a pnpm dev dependency (it is not installed now).
   - `pnpm` scripts for typecheck, run and test, with seeds and budgets.
   - Where specs live, and how Prettier and Fallow treat `.qnt` files.
   - When `verify` is allowed (it needs a JDK in CI).
   - How to read results: the exit code and the `--out` JSON.
3. **Guidance for our domain.** Lifecycle and workflow models (sessions, tenancy, records), not consensus protocols.
   Say explicitly that Choreo isn't used for single-service lifecycles, and when _not_ to model (vibe-verify).
4. **Literate spec conventions** (§5).
5. **TypeScript MBT conventions.**
   - Which library to use, and whether the Effect peer conflict can be resolved.
   - Drivers placed at the module or the product boundary.
   - Handling `bigint`.
   - Writing `step` as `any {…}`.
   - Seeds and the trace budget in CI.
   - Replaying named runs as regression tests.
6. **Relation to the requirements BDD suite.** Whether Quint runs back Cucumber scenarios or the other way round,
   without duplicating evidence.
7. **Coexistence with Studio.** Hand-written specs live apart from Studio's store. Studio's code-derived models act as
   a cross-check.
8. **A reviewer checklist.** Upstream `review.md`, plus:
   - Every requirement is covered.
   - Every action has an observation that traces reach.
   - Every assumption is encoded as a checked `run`.
