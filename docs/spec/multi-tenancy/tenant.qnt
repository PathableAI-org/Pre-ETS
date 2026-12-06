// The tenant types of the multi-tenancy theme. The module is stateless: no const, no var and no action. It is not an
// entry model, so it has no check of its own; the protocols that import it are checked.
module tenant {
  // A tenant alias: the short name that selects a tenant.
  type Alias = str
}
