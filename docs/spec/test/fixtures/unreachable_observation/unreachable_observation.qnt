module unreachable_observation {
  var c: int

  action init = c' = 0

  action inc = all {
    c < 3,
    c' = c + 1,
  }

  action stay = c' = c

  action step = any { inc, stay }

  // PREETS-FIXTURE-001 AC1
  observation neverHundred = c > 100
}
