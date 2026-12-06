// The main module reaches init and step through a module that re-exports them.
module base {
  var x: int

  action init = x' = 0
  action step = x' = 1 - x
}

module mid {
  import base.*
  export base.*
}

module relay {
  import mid.*
}
