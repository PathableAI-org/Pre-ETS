module counter {
  const Limit: int

  var c: int

  action init = c' = 0

  action step = all {
    c < Limit,
    c' = c + 1,
  }
}

module entry_param {
  import counter(Limit = 3).*

  // PREETS-FIXTURE-001 AC1
  invariant nonNegative = c >= 0
}
