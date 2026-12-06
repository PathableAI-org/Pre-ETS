// A parameterised module, instantiated by the runnable main module of the same file.
module counterCore {
  const Max: int

  var n: int

  action init = n' = 0
  action step = n' = (n + 1) % Max
}

module params {
  import counterCore(Max = 3).*
}
