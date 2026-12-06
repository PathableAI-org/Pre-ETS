module deep {
  import shapes.* from "../../../shapes"
  import checked.* from "../../../checked"

  var n: int

  action init = n' = 0
  action step = n' = (n + 1) % 3

  observation reachedTwo = n == 2
  invariant small = n < 3
}
