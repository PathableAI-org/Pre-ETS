// The tenant types of the multi-tenancy theme. The module is stateless: no const, no var and no action. It is not an
// entry model, so it has no check of its own; the protocols that import it are checked.
module tenant {
  // A tenant alias: an opaque symbol that names one tenant. Models compare aliases only for equality and never read
  // the number inside; only check modules name concrete aliases, such as Tenant(1) and Tenant(2).
  type Alias = Tenant(int)
}
