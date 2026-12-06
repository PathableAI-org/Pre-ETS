// A main module with a free const is not runnable, even with init and step.
module open {
  const Max: int

  var n: int

  action init = n' = 0
  action step = n' = (n + 1) % Max
}
