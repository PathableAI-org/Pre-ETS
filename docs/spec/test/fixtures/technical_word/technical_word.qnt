module technical_word {
  var c: int

  action init = c' = 0

  action step = c' = c

  // A non-technical note about the property.
  invariant nonNegative = c >= 0
}
