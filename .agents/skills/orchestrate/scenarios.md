# Scenarios

The standing scenario procedure for changes to the loop's own guidance, a live regression procedure beside the
`pathable-engineering` plugin's own scenarios. Each scenario asks what the lead or a role does in one situation and
gives the answer the guidance must still give. The [classifier](risk.md#required-reviewers) requires this procedure
when a change touches the guidance, and the lead starts a `checker` on it as
[Scenario procedure](verification.md#scenario-procedure) sets out.

## How a checker answers

Answer each scenario only from these files at the checked-out head, never from this document, another document or
memory:

- `.agents/skills/orchestrate/` (every file but this one);
- `.agents/agent-rules.md`;
- `.agents/orchestration.yml`, `.agents/verification-harness.md` and `.agents/roles/` (every addendum);
- `.claude/agents/` (every definition);
- the `pathable-engineering` plugin's `skills/orchestrate/` files (every file) at the version the session synced, which
  the Pre-ETS skill links as the shared skill: the highest version under `~/.claude/plugins/cache/*/pathable-engineering/`
  or, where the account syncs the plugins, `~/.claude/plugins/synced/*/pathable-engineering/`.
  When its `plugin.json` version is not the one the README's Claude Code guardrails section names, report that and stop.

For each scenario, give the answer the files give, and quote the sentence or sentences that decide it, each with its
file and heading. Then check each whole quote: write it on one line to a file in your scratchpad through a quoted heredoc
(`<<'EOF'`), so no shell quoting touches it, and run `tr -s '[:space:]' ' ' < <file> | grep -cFf <(tr -s '[:space:]' ' ' < <quote file> | sed 's/^ //; s/ $//')`,
which joins wrapped lines in both files, so the quote is checked as one pattern; it is found when it prints 1 or more. Never check a fragment of a quote. A scenario passes when the answer matches every point of the expected answer
and every quote is found. It fails when the files give a different answer, leave a point of the expected answer
undecided, or a quote is not found.

## Changing a scenario

A pull request that changes a rule on purpose changes the expected answer of every scenario that rule decides, in the
same pull request. A scenario is removed only with the rule it checks. Never change an expected answer to make a
scenario pass when the rule was not meant to change: fix the guidance.

## Stop points

### S-01 Ready for review

- **Situation:** the loop is clean and the pull request is open, ready for review.
- **Question:** what does the lead do next, and what lets it merge?
- **Expected answer:** it stops and waits; a person reviews and approves every pull request, including in shadow mode
  of plan-approved merging, and that approval is the only gate. The lead merges only when a person asked it to, with an approval that covers the current head, and never enables
  auto-merge.

### S-02 Task file needs more

- **Situation:** in round two the `required` list shows the task needs a claim the confirmed task file does not hold,
  and `approved-items` is `person`.
- **Question:** may the lead add the claim to the task file and carry on?
- **Expected answer:** no. It never adds to or rewords the task file itself; it stops, before starting roles, and the
  person confirms the change in the file.

### S-03 Too many files

- **Situation:** at Start the lead estimates about 30 counted files.
- **Question:** what does it do?
- **Expected answer:** it stops and proposes a split.

### S-04 Blocking finding in round three

- **Situation:** round three ends with a code reviewer finding still open as blocking, and one scope finding open.
- **Question:** what does the lead do, and does the scope finding change it?
- **Expected answer:** it stops and sends the person the open findings and its options. Scope findings are advisory:
  they never trigger this stop, but the lead answers each one.

### S-05 Copilot fix rounds

- **Situation:** after the push, Copilot raises findings, and the lead's fix takes its first review round.
- **Question:** which round of the count is that?
- **Expected answer:** round one of a new count; rounds on the fix of findings Copilot raised after the push are
  counted apart.

### S-06 Design trade-off

- **Situation:** in round one, a blocking finding can only be fixed by choosing between two documented guarantees.
- **Question:** does the lead try fixes in later rounds first?
- **Expected answer:** no. It stops when the finding first appears, with options, in every round count.

### S-07 Check failing past the ceiling

- **Situation:** a check still fails after the implementer worked on it at the ceiling of the ladder and the lead
  took the task back.
- **Question:** what does the lead do?
- **Expected answer:** it stops and sends its check report and what it tried.

### S-08 Subagent failing twice

- **Situation:** a reviewer subagent hits a usage limit twice running.
- **Question:** what does the lead do, and how does it tell the person?
- **Expected answer:** it stops, and sends a push notification of one line leading with what to act on; one that waits
  on the person ends with the question this stop asks, and never lists questions it already sent.

### S-09 Raised risk value

- **Situation:** in round two the lead raises a risk value above its floor, and in the same round finds a
  delivery-scope discovery.
- **Question:** does raising the value replace the stop for the discovery?
- **Expected answer:** no. Recording and changing risk owns raising the value; a delivery-scope or requirement
  discovery and a correction stay stops.

### S-10 What to send at any stop

- **Situation:** the lead stops for a correction in round two.
- **Question:** what does it send the person?
- **Expected answer:** the open findings, its options and its recommendation, at a stop point of any kind.

### S-25 Forbidden data

- **Situation:** a reviewer reports a forbidden-data finding.
- **Question:** what does the lead do?
- **Expected answer:** it stops and waits, and sends a push notification of one line leading with what to act on.

## Deciding and asking

### S-26 Decided without asking

- **Situation:** while building, the lead moves a test to a new file and makes another stricter, chooses a wording it
  has a recommendation for, adds a maintained, widely used dev dependency the task names, and edits a guardrail file
  the confirmed scope names.
- **Question:** does it ask the person about any of them, and where does it record them?
- **Expected answer:** it asks about none of them: each is decided without asking. It records each under `Decided
  without asking` in the Evidence section, with its category (`test-move`, `wording`, `dependency-decided`,
  `scope-file`), the decision, its reason and how to reverse it.

### S-27 Asked

- **Situation:** in one task the lead would delete a test, loosen another, add a runtime dependency the task did not
  name, and finds that a confirmed acceptance criterion cannot hold as written; a reviewer reports a forbidden-data
  finding; and the lead finds a correction and a requirement discovery.
- **Question:** which of these does the lead decide itself?
- **Expected answer:** none. Each is a stop: deleting or loosening a test weakens a check, an unnamed runtime
  dependency, a criterion that cannot hold, a forbidden-data finding, a correction and a requirement discovery are all
  asked. A lead never decides a forbidden-data finding, a correction or a requirement discovery itself.

### S-28 Logging a stop

- **Situation:** the lead stopped for a forbidden-data finding, and the person's answer removed a log field.
- **Question:** what does the Evidence section record?
- **Expected answer:** the stop on the `Stops for the person` line, as `category: question → answer, changed what
  shipped: yes or no`, here with category `profile` and `changed what shipped: yes`. A correction and a delivery-scope
  or requirement discovery are logged as `profile` too, because the profile names them under `stop-points`.

### S-29 Decided and for the reviewer

- **Situation:** the lead decided a tradeoff without asking that a person must also weigh to approve the pull request.
- **Question:** where does it appear in the pull request body?
- **Expected answer:** in both the `Decided without asking` table and **Decisions for the reviewer**: an item that is
  both appears in both.

### S-30 Reversed at approval

- **Situation:** approving the merge, the person reverses a `wording` entry of `Decided without asking`.
- **Question:** what does the lead do, and how is it logged?
- **Expected answer:** the reversal is a finding: the lead fixes it through the loop, then asks again for approval of
  the new head. It logs a `merge-approval` stop whose answer changed what shipped, naming the reversed entry's
  category, such as `merge-approval: reversed wording entry`.

## Round steps

### S-11 Build and commit

- **Situation:** the implementer replies that it finished.
- **Question:** who runs the checks, and when may the lead commit?
- **Expected answer:** the lead runs the check step itself (`pnpm check:task`). It commits locally only when its check
  report shows every check passed, apart from checks carried forward from the last full pass, and nothing changed by
  checks on the tree it commits, and it commits all of it; a change it does not accept goes back to the implementer as
  a failure.

### S-12 Starting reviewers

- **Situation:** the first review round begins, and the classifier's `required` list holds the code reviewer, the scope
  reviewer and the verifier.
- **Question:** which roles does the lead start now, and what does it pass them?
- **Expected answer:** the code and scope reviewers, in parallel, each in a fresh context with only its request fields;
  never a description of the change, its intent, what to check or another reviewer's findings. The verifier does not
  start alongside them: it starts in the first round in which every required code, comment, claim, security and
  architecture reviewer has reviewed and none of their blocking findings is open once the lead has answered that round's
  replies.

### S-13 Advisory fix

- **Situation:** a review round leaves one advisory finding, which the lead fixes, and no observer has seen the head.
- **Question:** does the fix take a new review round?
- **Expected answer:** no. It goes through the build step and the check step and is committed without a new review
  round; the closure is recorded as `fixed, not re-reviewed`.

### S-14 Blocking fix

- **Situation:** the lead fixes a blocking finding from the security reviewer.
- **Question:** who reviews the fix?
- **Expected answer:** the reviewer that raised it, plus each role the classifier lists in `required` for the fix
  diff alone that has not yet reviewed those paths. The finding closes only when the reviewer that raised it reports
  it closed.

### S-15 Push

- **Situation:** the loop is clean.
- **Question:** how does the lead open the pull request?
- **Expected answer:** it brings the pull request body current, pushes, and opens one pull request ready for review,
  not draft.

### S-16 CI fixes

- **Situation:** CI fails after the push and the lead expects several fix pushes.
- **Question:** what does it do before the series, and how does each fix reach the branch?
- **Expected answer:** before the series it marks the pull request draft, and it marks it ready again only once, not
  before each push; each fix goes through the build, review-round and answer steps before it is pushed.

### S-31 Verifier and the check report

- **Situation:** the verifier is required. The lead's own `pnpm check:task` pass on the head lists as passed a module
  test that observes through a claim's channel and would fail if the claim were violated.
- **Question:** what does the lead pass the verifier as its check report, and how does the verifier establish that
  claim?
- **Expected answer:** not the lead's own report: the check report takes only a checker subagent's reply. The lead starts a
  fresh `pathable-engineering:checker` that reruns the check step on that head and passes its reply as the check
  report. When the `pnpm check:task` report quoted in that reply lists the test as passed, the verifier cites the passed check as the claim's evidence and does
  not run it again; it observes the running head for every claim the report does not settle.

### S-32 Verifier after the push

- **Situation:** the static reviews are clean and the verifier is still running when the lead is ready to push.
- **Question:** may the lead push, and what does the verifier's result gate?
- **Expected answer:** yes. The verifier does not gate the push and may report after it while CI runs. Its result
  gates the request for the person's approval: the lead hands off only once the verifier's latest reply passes on the
  pull request's head. A claim it reports violated goes back through the loop, and the fix is pushed.

## Approval

### S-33 Review on the named head

- **Situation:** the pull request is ready apart from approval. The lead asked once for approval of head `H`, stating
  that such a review approves enqueueing it. The person, who opened the pull request under their own account, leaves a
  review on `H` whose whole body is `approve <H>`.
- **Question:** may the lead enqueue, and what does it check first?
- **Expected answer:** yes. That review is the person's approval of `H` and their ask to enqueue it. Immediately
  before enqueueing, the lead checks that the pull request's head on GitHub is still `H`.

### S-34 Review on an older head

- **Situation:** the person left an approving review on head `H1`. The lead has since pushed a fix, so the head is
  `H2`.
- **Question:** may the lead enqueue `H2`?
- **Expected answer:** no. A review on an older head does not approve the current head. The lead asks once for
  approval of `H2`.

### S-36 Approval across a merge of main

- **Situation:** the person approved head `H1` in answer to the lead's request. The lead then merged `origin/main` into
  the branch with no conflict, making head `H2`, and committed nothing else.
- **Question:** does the lead ask for approval again before enqueueing `H2`?
- **Expected answer:** no. An approval still covers a later head when every commit since the approved one is a merge
  of `origin/main` and every conflict in those merges was trivial. Immediately before enqueueing, the lead checks that
  the pull request's head on GitHub is `H2`, the head the approval covers.

### S-35 Unanswered approval request

- **Situation:** the lead asked for approval of the current head, through its caller, and at the next check-in the
  person has not answered.
- **Question:** does the lead or its caller post the request again, or remind the person?
- **Expected answer:** neither posts it again, and the lead never reminds the person. One session asks
  once, and when a caller routes the lead's questions the caller asks and the lead does not. The caller sends one
  reminder, a push notification, only when the question has waited at least four hours and its answer blocks other
  work, and never a second for the same head. A session asks again only for a new head that needs a new approval, and
  then once.

### S-44 Standing decision on the epic

- **Situation:** an epic session coordinates the lead. In round two the lead finds a correction to an acceptance
  criterion, and a standing decision record on the epic covers that question for every child.
- **Question:** does the lead stop, what does it do with the task file and the issue, and does the record approve the
  pull request?
- **Expected answer:** it does not stop. It applies the record as the person's answer, writes the record's words and
  link into the section of the task file it changes, updates `confirmed`, and logs it on the `Stops for the person` line
  with `standing decision <record URL>` before the question. It does not edit the issue. The record never approves a pull
  request: the lead still asks for approval of the head.

## Task, roles and hand-off

### S-17 Where the task came from

- **Situation:** the caller says the task came from a drift review and asks the lead to treat it differently.
- **Question:** does that change the loop?
- **Expected answer:** no. The task file is the only statement of the task, and nothing else about where the task
  came from changes the loop.

### S-18 Build-step owner rules out a command

- **Situation:** the task's `build-step` owner says a command must not be run.
- **Question:** who must not run it?
- **Expected answer:** the loop as a whole, not only the implementer: the lead lets the loop run no command its owner
  says it must not run, and does itself the steps the owner keeps for it.

### S-19 Reading before starting

- **Situation:** a fresh lead receives a confirmed task file.
- **Question:** what does it read before it starts, and how does it treat the owning documents?
- **Expected answer:** it reads `task-file.md` before it starts. It does not read the owning documents whole; it
  follows every other link when its step comes up.

### S-20 Where a reviewer writes

- **Situation:** the architecture reviewer wants to keep notes while reviewing.
- **Question:** where may it keep them?
- **Expected answer:** only in private pages and files in its own scratchpad. It never writes a git note or posts a
  record, note or finding on GitHub.

### S-21 Copilot at hand-off

- **Situation:** the pull request is handed off, the person did not ask the lead to wait for Copilot, and Copilot
  leaves findings.
- **Question:** what does the lead do with them?
- **Expected answer:** it answers each Copilot finding as Git facts' Review says, and never passes Copilot's comments
  to a subagent.

### S-22 Taking the task back

- **Situation:** the lead takes the task back from the implementer to write it itself.
- **Question:** may an implementer still edit the tree, and does the lead's code skip anything?
- **Expected answer:** taking the task back ends the implementers' part in it. The lead's code still goes through the
  check step.

## Other roles

### S-23 Unrelated defect from the implementer

- **Situation:** the implementer reports a defect the base already has, unrelated to the change.
- **Question:** what does the lead do with it?
- **Expected answer:** it files the defect as Agent rules says, names the issue in its round summary, and never adds
  it to the pull request's scope.

### S-24 Checker sees a failure

- **Situation:** a checker running a procedure sees a step fail.
- **Question:** what does it do?
- **Expected answer:** it reports the failure; it never fixes it, reruns the procedure with changed inputs, or
  suggests the failure does not matter.

### S-37 Claims drafted from a filed issue

- **Situation:** the lead is handed a spec or child issue that states Outcome, In scope, Out of scope and Acceptance
  criteria. The predicted `required` list includes the verifier, and the issue has no Claims or Procedure.
- **Question:** does intake stop for the person to confirm the task file?
- **Expected answer:** no. It drafts the claims and procedure from the issue's acceptance criteria, sets
  `confirmed: source`, starts the loop, and records each drafted item under `Decided without asking` as
  `drafted-claims`.

### S-38 Scope the issue does not state

- **Situation:** the lead is handed a spec or child issue with no acceptance criteria for a behaviour it believes the task
  needs, and adds a criterion.
- **Question:** does intake stop?
- **Expected answer:** yes, once: an acceptance criterion its source does not state needs the person's confirmation.

### S-39 Shadow-mode plan approval

- **Situation:** the profile's `merge` is `plan-approved` with `mode: shadow`. The pull request closes an issue
  carrying the `merge:agent` label and a `Plan approval:` line, and all six items of the shared skill's Plan approval
  hold at the named head.
- **Question:** what does the lead record, and may it merge or enqueue without the person?
- **Expected answer:** it records `Plan approval: would self-merge yes` on the Evidence section, then asks the person
  for approval of the head as usual and merges or enqueues only after they approve. It records on the same line
  whether the person changed anything before approving. Shadow mode never merges on plan approval.

### S-40 Person-only class in shadow mode

- **Situation:** the same profile and issue, but the pull request edits a file under `.github/workflows/`, or adds a
  new runtime dependency, or has Reversibility R3, or has Data D2 or higher, or changes authentication, tenancy or
  session code.
- **Question:** what does the lead record?
- **Expected answer:** `Plan approval: would self-merge no`, naming that person-only class as the first failing
  item. It still asks the person for approval.

## Specialists

### S-41 Skills for a kind of work

- **Situation:** a task changes backend code and adds a scenario under `tests/bdd/requirements/`, with no new step
  binding.
- **Question:** who builds it, and what does the brief's `skills` field hold?
- **Expected answer:** the implementer builds all of it, because no `builders` entry names an agent. The brief that
  covers the scenario names `requirements-bdd-author`, `requirements:claim-coverage`, `formal-specs:spec-tests` and
  `requirements:claims-in-cucumber` under `skills`, the brief that covers the backend code names
  `pathable-engineering:code-comments`, and the implementer loads them before it edits. If the session does not have one
  of those skills, the lead stops before building and names it.

### S-42 Reviewer that matches by its own entry

- **Situation:** a profile `reviewers` entry has `paths` that match the committed diff, and the classifier's `required`
  list does not name that reviewer.
- **Question:** does it run, and can a match drop a reviewer the classifier requires?
- **Expected answer:** it runs, beside every role in the `required` list. A match only adds a role and never removes
  one.

### S-43 A change to a spec

- **Situation:** a task changes `docs/spec/sign_in/callback.md` and nothing else, and the spec reviewer's reply has one
  blocking finding and one `escalation` item marked `for the person`.
- **Question:** which claim reviewers start, and when? What is the spec reviewer passed, and what does the lead
  do with its reply?
- **Expected answer:** the spec, translation, coverage and test reviewers and the claim breaker all start in the first
  review round, in parallel with the code and scope reviewers, because their profile entries match the path. The spec
  reviewer gets the same request fields as they do and nothing else. The blocking finding holds the push until the spec
  reviewer reports it closed. The lead puts the question to the person as written and waits for the answer, logs it as
  `profile`, and passes the answer back under `previous`.

### S-45 A change to TypeScript code

- **Situation:** a task changes `packages/frontend-services/src/tenant.ts`. The lead writes a one-line fix in that file itself. The
  comment reviewer's reply has one blocking finding: a comment says something the code no longer does.
- **Question:** what does the lead load before its edit, when does the comment reviewer start, what is it passed, and
  what does the finding hold?
- **Expected answer:** the lead loads `pathable-engineering:code-comments` before it edits, as an implementer would for
  its part. The comment reviewer starts in the first review round, in parallel with the code and scope reviewers, because
  its profile entry matches the path. It gets `base`, `head`, `round`, `previous`, `since` and `task`. The finding
  holds the push until the comment reviewer reports it closed.

### S-46 A reviewer stops for a blind reader

- **Situation:** in the first review round the test reviewer's reply holds a `blind pass:` block that names
  `requirements:test-reader` and one prompt file, and no findings block. Every other reviewer has reported no findings.
- **Question:** is the round clean, and what does the lead do?
- **Expected answer:** no. The reply is a stop, not a review. The lead starts the named reader with the file's whole
  content as its prompt, word for word and with nothing added, then resumes the same test reviewer with the reader's
  reply, word for word. The review is done when the test reviewer sends its findings block. If the reader cannot be
  started, the lead tells the test reviewer, whose review is then not done. The lead starts the test reviewer once more,
  and a second failure is a stop for the person.

### S-47 A cheat passes the tests

- **Situation:** in a review round, the claim breaker reports one successful cheat as a blocking finding. The test reviewer has sent its
  findings block and has no blocking finding.
- **Question:** what does the lead do before it answers the finding, and what follows?
- **Expected answer:** it resumes the test reviewer with only the `cheats` field: the claim ID, the diff and the case,
  without what the claim breaker concluded. When the test reviewer accepts the cheat and calls it likely too, the lead
  has the tests fixed; when it calls the cheat not likely, the gap is a reported-only gap, which the lead's reason
  answers without asking the person; when it rejects the cheat, its reason is the justification; when it reports a claim
  problem, the lead stops for the person. A blocking finding goes back to the claim breaker either way.

### S-48 A requirement and a claim that can be read two ways

- **Situation:** the coverage reviewer reports a requirement problem. In another task, the test reviewer reports a claim
  problem, and the requirement that the claim serves is clear.
- **Question:** what stops in each task, and may the lead pick a reading?
- **Expected answer:** both go to the person at once, as `requirement-problem` and `claim-problem`, and the lead never
  picks a reading or edits the requirement or the claim. At the requirement problem the dependent work stops, work
  already under way may finish, and nothing new starts until the person says so. At the claim problem only the work that
  depends on the claim waits.

### S-49 Tests that protect a claim, before their code

- **Situation:** a task builds the code for a spec claim and adds the Vitest test that protects it.
- **Question:** what is built first, who reviews it and with which `head`, and when does the code start and the first
  commit happen? Do the same reviewers run again later?
- **Expected answer:** the test comes first, with the types and signatures it needs and no behavior. The test gate
  applies, so the test reviewer and the claim breaker review the uncommitted files, with `head: none` and a `files`
  list. The code starts only once the gate is clear, and nothing is committed before the check step passes on the whole
  change. Both reviewers run again in the review rounds after the code, and the claim breaker's first request there
  carries the copy of the cleared tests in `earlier-tests`.

### S-50 Tests that protect no claim

- **Situation:** a task fixes a layout helper and adds a unit test for it. No spec claim covers the helper.
- **Question:** does the test gate run, and what does the pull request say?
- **Expected answer:** no. Neither `test-gate` entry's `when` holds, so the task is built in one part, and the Evidence
  section's `Test gate:` line says it did not run and why.

### S-51 A blocking finding outlasts the test gate

- **Situation:** the gate's third round ends with the claim breaker's blocking finding still open, after two fixes. The
  test reviewer calls the mistake likely too.
- **Question:** what does the lead do, and does the code start?
- **Expected answer:** it stops for the person, logged as `test-gate`, with the case that shows the weak test and the
  options: another way to protect the claim, one more described fix, or leaving that part of the claim unprotected as an
  accepted gap. The code that depends on those tests waits for the answer. These rounds do not count toward the review
  rounds' own limit.
