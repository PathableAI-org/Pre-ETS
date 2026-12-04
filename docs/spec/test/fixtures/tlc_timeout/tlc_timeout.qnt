module tlc_timeout {
  var a: int
  var b: int
  var d: int
  var e: int

  action init = all { a' = 0, b' = 0, d' = 0, e' = 0 }

  action step = all {
    nondet x = 0.to(200).oneOf()
    nondet y = 0.to(200).oneOf()
    nondet z = 0.to(200).oneOf()
    nondet w = 0.to(200).oneOf()
    all { a' = x, b' = y, d' = z, e' = w },
  }

  // PREETS-FIXTURE-001 AC1
  invariant bounded = a >= 0 and b >= 0 and d >= 0 and e >= 0
}
