# Intake

Turn what the person handed you into a confirmed [task file](task-file.md). Intake runs in the session the person is
talking to, before the loop, and only when you were not handed a confirmed task file. It builds nothing. When a
[caller](fresh-context.md#callers) started you, send your interview questions to it; it
relays them to its person.

1. **Fill from the source.** Copy text word for word, or name the document that holds it. Never summarize or reword.
   - **A task file whose `confirmed` is empty:** keep its sections and front matter as the draft, fill only what is
     missing from its `source`, and confirm the whole file at step 5.
   - **A spec or child issue**: read it with `gh api repos/{owner}/{repo}/issues/<n>`, and for a child its parent
     spec for what the child leaves open. Outcome and In scope fill the sections of the same name; Out of scope fills
     Exclusions; Requirements fills `requirements`; Requirements, the Verification acceptance bullets and Completion
     evidence fill Acceptance criteria; Verification's numbered claims, when present, fill Claims. A child issue's
     What to build supplies Outcome and In scope, its Acceptance criteria fill Acceptance criteria, and its parent's
     Out of scope fills Exclusions.
     A maintainer comment that changes the scope overrides the body; it is part of the issue, so applying it needs no
     confirmation. When an epic session coordinates you, a [standing decision](SKILL.md#standing-decisions)
     record that covers the issue overrides its wording in the same way: copy the record's words and its link.
   - **Part of an issue:** as above, with the person's bounded text, quoted, as In scope.
   - **A task from a [task source](SKILL.md#task-sources):** every key and section
     as the source's table says.
   - **A prose goal:** the person's words, quoted, under the sections they answer.
   - `branch`: the branch handed to you, or a new name as
     [Branches](SKILL.md#branches) sets.
   - `expected-paths`: the paths the task will touch, as globs, looked up yourself from the source and the code; a
     task file that already holds the key keeps it. Then run
     `pnpm classify --paths <expected-paths> --task <task file>` (or `--requirements <IDs>` before the file exists)
     for the predicted `required` list, and estimate the counted files by
     the profile's `size-limit` rule. When the
     key is `none`, run the classifier without `--paths` as [Start](SKILL.md#start) step 5 does, and judge the items
     at step 2 from the requirement IDs and the paths the task will touch.
   - Acceptance criteria: start each criterion that only the pull request body can satisfy with
     `(pull request body)`, as [Sections](task-file.md) sets. A marker you add to a criterion copied from an issue is
     a drafted item (step 3); on any other source the file then needs the person's confirmation.
2. **List what is missing.** Outcome, In scope, Exclusions and Acceptance criteria are always needed, and
   `requirements` when the work implements requirements. A task with behavior also needs what
   [Claims](task-file.md#claims) lists, judged from the predicted output and from any
   [content signal](risk.md#floors-and-the-classifier) it lists under `notPredicted`
   that is likely (when unsure, draft the item):
   - a Procedure for any feature, or for tooling that adds or changes what a command or script does;
   - Claims when the predicted list includes the
     [verifier](risk.md#required-reviewers);
   - Plan-held items the task needs: telemetry rows when a reversibility reason names an observability module or
     telemetry, public signatures when one names exported package types or the architecture reviewer is predicted;
   - User flows when it changes UI, which a predicted UX reviewer marks.

   With `approved-items: source`, an item the source lacks is a
   [correction](SKILL.md#corrections): stop and report it.
3. **Nothing missing, nothing in your words:** set `confirmed: source` and go to step 6. There is no interview and no
   stop. A filed issue is confirmed scope: when the source is a spec or child issue and it states
   Outcome, In scope, Exclusions and Acceptance criteria (and `requirements` when the work implements requirements),
   draft every other missing item (Claims, Procedure, Plan-held items, User flows and `(pull request body)` markers)
   yourself from its acceptance criteria with the `plan-verification` skill, set `confirmed: source`, and go to step
   6, with no interview and no stop. Record each drafted item under `Decided without asking` as `drafted-claims` in
   the pull request.
4. **Grill for the rest.** Run the `grilling` skill at once: its first round is your question to the person. Seed its
   design tree from the missing fields only, in this order, and not from the delivery tree in [the planning file](../../planning.md#delivery): Outcome;
   `requirements`; In scope and Exclusions; Acceptance criteria and User flows; then Claims, Procedure and Plan-held
   items. Each question's recommended answer is your draft of the field, so "yes" accepts it; draft claims and the
   procedure from the acceptance criteria. Look facts up yourself, as that skill says.

   Stop, write nothing and point the person on when the answers show the goal needs:
   - new or changed behavior that no accepted requirement covers: the `requirements-author` skill;
   - a feature with no spec: `/pathable-engineering:grill-me`, then `/pathable-engineering:to-epic`.

   Intake never stands in for the [requirements](../../../docs/requirements/README.md) workflow or the
   plugin planning flows (`grill-me`, `to-epic`, `to-tickets`).

5. **Confirm once.** Write the file from the answers, show the person the whole file, and ask for one confirmation.
   When the loop will start in a fresh context, ask in the same message which effort the lead runs at, recommending
   `medium`, or `high` when the predicted `required` list includes the verifier or the estimate is above 10 counted
   files; the person decides, and the answer is not written into the file. Show the predicted roles there too, and a
   non-empty `newFiles` list from the prediction, so the person confirms each as a new file or corrects the pattern.
   On yes, set `confirmed` to the person and the date; when the person confirmed through a caller, use the
   delegated form [task-file.md](task-file.md) sets. This is the only stop before the build; a change they ask for
   is shown again in full.
6. **Start the loop** with the file as its only input, [Start](SKILL.md#start): in this session when intake was
   short, otherwise in a fresh context at the effort the person chose, as [fresh-context.md](fresh-context.md#starter) sets out.
