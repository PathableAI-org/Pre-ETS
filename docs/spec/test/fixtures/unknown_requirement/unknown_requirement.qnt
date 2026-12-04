module unknown_requirement {
  var c: int

  action init = c' = 0

  action inc = all {
    c < 3,
    c' = c + 1,
  }

  action stay = c' = c

  action step = any { inc, stay }

  // PREETS-FIXTURE-999 AC1
  invariant nonNegative = c >= 0
}
