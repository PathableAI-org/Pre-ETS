module free_const {
  var c: int

  action init = c' = 0

  action inc = all {
    c < 3,
    c' = c + 1,
  }

  action stay = c' = c

  action step = any { inc, stay }

  const Limit: int

  // PREETS-FIXTURE-001 AC1
  invariant nonNegative = c >= 0
}
