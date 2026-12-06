// Types about tenants that more than one component uses and that no one component owns. Types shared with no clear
// owner live in docs/spec/shared/; a shared type that has a clear owner stays in that component and is reached from
// there. The module is stateless: no const, no var and no action. It is not an entry model, so it has no check of its
// own; the components that import it are checked.
module tenant {
  // A tenant alias: the short name that selects a tenant.
  type Alias = str
}
