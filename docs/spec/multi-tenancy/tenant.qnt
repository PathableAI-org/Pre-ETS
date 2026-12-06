// The tenant types of the multi-tenancy theme. A type-only library: no const, no var and no action. `check`
// typechecks it, and the runnable models that import it check the rest.
module tenant {
  // A tenant alias: an opaque symbol that names one tenant. Models compare aliases only for equality and never read
  // the number inside; only check modules name concrete aliases, such as Tenant(1) and Tenant(2).
  type Alias = Tenant(int)

  // What tenant resolution answers for a request: the selected tenant, or no tenant at all.
  type Result =
    | Selected(Alias)
    | NotFound
}
