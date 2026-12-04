module lint_then_gates {
  var c: int

  action init = c' = 0

  action inc = all {
    c < 3,
    c' = c + 1,
  }

  action stay = c' = c

  action step = any { inc, stay }

  /// technical: tagged in a doc comment, so the lint accepts it.
  invariant nonNegative = c >= 0

  invariant belowTwo = c < 2
}
