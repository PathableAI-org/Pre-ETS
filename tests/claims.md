# Spec claims that tests do not fully protect

The record the [Tests](../.agents/planning.md#tests) section of the planning file names. The `formal-specs` plugin's
`claim-coverage` skill says when a claim is pending and what an accepted gap is.

## Pending claims

A claim whose code is not built and that no marked test holds. The change that adds the claim adds its row, and the
change that builds the code removes it. A row gives the claim ID, the part that waits (or "all") and what it waits for.

None recorded. The claims accepted before this record began have not been sorted yet, so a missing row does not show that
a claim's code is built.

## Accepted gaps

A claim, or a part of one, that the person agreed to leave unprotected. Only the person accepts one, one claim at a
time. A row gives the claim ID, the part left unprotected, the reason, and who accepted it and when. The change that
protects or retires the claim removes the row.

None recorded.
