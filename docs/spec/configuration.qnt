// The tenant configuration that governs sessions, as the components that use it see it: a source of current values
// that other components read. Configuration is state that changes during a run, when an operator replaces the tenant
// file. Values are abstract clock ticks, matching the cache's TTLs, so a consumer can pass `Ttls = IdleTimeouts`.
//
// A consumer reads `policy` inside its own step and keeps any snapshot in its own state. There is no `read` operation
// and no `answer`. Changes are untimed; the cache stays the only time source.
//
// Assumes: one tenant; the tenant file is valid whenever it is read, and every idle timeout it holds is one of
// `IdleTimeouts`.
// Guarantees: the effective idle timeout is always one of `IdleTimeouts`, all positive; a change takes effect for
// every read after it. The module has no stutter action of its own and never deadlocks (`change` is always enabled),
// but a change to the current value can repeat the state, so a consumer must not assume a step makes progress. A
// consumer stutters it with `unchanged` in its own steps.
//
// tenantConfiguration is parameterised by the idle timeouts. The `configuration` module at the end instantiates it to
// check this model on its own.
//
// Covers: the tenant's effective idle timeout, and an operator changing it, including to the same value.
// Leaves out: multiple tenants and tenant scoping, the warning lead, OIDC settings, omitted settings (defaults) and
// invalid settings, the 5-30 minute domain and minutes as units, a clock, and any consumer.
// Cites: no requirement yet. Every property is technical. PREETS-SESSION-008 AC2-AC4 are cited by the iteration that
// wires configuration into session creation and renewal.
module tenantConfiguration {
  // The idle timeouts the tenant file may hold, in clock ticks; all positive.
  const IdleTimeouts: Set[int]

  // The configuration that governs sessions; a record so later iterations can add fields.
  type SessionPolicy = { idleTimeout: int }

  // A change, for bookkeeping.
  type Change =
    | Start
    | Changed({ timeout: int, policyBefore: SessionPolicy })

  // The tenant's current configuration.
  var policy: SessionPolicy
  // Bookkeeping, read only by properties: the latest change and the policy just before it, or Start after init.
  var lastChange: Change

  // Starts with any idle timeout of IdleTimeouts. Tests call this through init.
  action init = all {
    nondet t = IdleTimeouts.oneOf()
    all {
      policy' = { idleTimeout: t },
      lastChange' = Start,
    },
  }

  // An operator replaces the tenant file with `timeout`; the same value is allowed.
  action change(timeout: int): bool = all {
    policy' = { idleTimeout: timeout },
    lastChange' = Changed({ timeout: timeout, policyBefore: policy }),
  }

  // Keeps every variable as it is; consumers use it in their own steps.
  action unchanged = all {
    policy' = policy,
    lastChange' = lastChange,
  }

  action step = {
    nondet t = IdleTimeouts.oneOf()
    change(t)
  }

  // technical: the effective idle timeout is one of IdleTimeouts, and every member of IdleTimeouts is positive.
  invariant policyInDomain =
    and {
      IdleTimeouts.contains(policy.idleTimeout),
      IdleTimeouts.forall(t => t > 0),
    }

  // technical: after a change to t, the idle timeout is t.
  invariant changeTakesEffect =
    match lastChange {
      | Changed(c) => policy.idleTimeout == c.timeout
      | Start => true
    }

  // technical: a change made the idle timeout larger.
  observation timeoutIncreased =
    match lastChange {
      | Changed(c) => policy.idleTimeout > c.policyBefore.idleTimeout
      | Start => false
    }

  // technical: a change made the idle timeout smaller.
  observation timeoutDecreased =
    match lastChange {
      | Changed(c) => policy.idleTimeout < c.policyBefore.idleTimeout
      | Start => false
    }

  // After a change the policy holds the new value.
  run changeTest =
    init
      .then(change(2))
      .expect(policy.idleTimeout == 2)

  // A change to the current value is allowed and leaves the policy as it was.
  run changeToSameValueTest =
    init
      .then(change(1))
      .then(all {
        assert(policy == { idleTimeout: 1 }),
        change(1),
      })
      .expect(policy == { idleTimeout: 1 })
}

// The configuration checked on its own, over two idle timeouts.
module configuration {
  import tenantConfiguration(IdleTimeouts = Set(1, 2)).* from "./configuration"
}
