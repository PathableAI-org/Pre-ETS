module checked {
  pure val double = 2 * 2

  run doubleTest = assert(double == 4)
}
