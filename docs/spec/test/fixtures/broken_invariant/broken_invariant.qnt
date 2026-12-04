module broken_invariant {
  var c: int

  action init = c' = 0

  action inc = all {
    c < 3,
    c' = c + 1,
  }

  action stay = c' = c

  action step = any { inc, stay }

  // technical: the counter stays below two; broken on purpose.
  invariant belowTwo = c < 2
}
