module dead_end {
  var c: int

  action init = c' = 0

  // No stutter action: once c reaches 2, no step is enabled, so the state is a deadlock.
  action inc = all {
    c < 2,
    c' = c + 1,
  }

  action step = inc

  // PREETS-FIXTURE-001 AC1
  invariant nonNegative = c >= 0
}
