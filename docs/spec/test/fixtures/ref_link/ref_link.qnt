module ref_link {
  var c: int

  action init = c' = 0

  action step = c' = c

  // PREETS-FIXTURE-001 AC1
  invariant nonNegative = c >= 0
}
