// How a server node verifies a request's session: the step behind `verifySession` in server.qnt.
//
// The node reads the session id from the request, then looks it up in the session cache, which is the cacheStore
// model (cache.qnt) as a nested instance. The lookup is one atomic cache read. A live record answers SessionAvailable.
// A missing or expired record answers NoSession, and a request that carries no session id answers NoSession without
// touching the cache. Sessions appear, end and expire only through environment steps and the cache's clock.
//
// Assumes: cacheStore's guarantees: its operations are atomic, an expired record is absent, and the cache clock is the
// only time source. The configuration model's guarantees: the effective idle timeout is always one of IdleTimeouts, all
// positive, and a change takes effect for every read after it. The request is fixed when verification starts.
// Guarantees: verification ends with exactly one answer of SessionResult, which server.qnt's `verifySession` takes.
// SessionAvailable only when the request carried an id whose record was live in the cache at the lookup step; the
// answer reflects the cache at that step. Verification never writes the cache. A session is created with the idle
// timeout in effect at that step, and a configuration change never changes the cache.
//
// sessionVerification is parameterised by the session ids it draws from, the idle timeouts the tenant may hold and the
// last clock value. server.qnt instantiates it, so its state stays apart from the server's; the `session` module at the
// end instantiates it to check this model on its own.
//
// Covers: reading the session id and the cache lookup, with a live session, an unknown id, an expired session, a
// missing id, and a session that is established or ended elsewhere, or expires, before the lookup; configuration
// changes, and creation of a session under the timeout in effect.
// Leaves out: renewal at the gate, the tenant check, the clock-skew `expired` outcome, cache unavailability, environment
// `touch` (renewal elsewhere), creating a session beyond the environment step, and concurrency between requests.
// Cites: PREETS-SESSION-008 AC2 and AC4 (partial).
module sessionVerification {
  // The identity of a session.
  type SessionId = str

  // The session ids the model draws from: enough for a live session and an unknown id.
  const SessionIds: Set[SessionId]
  // The idle timeouts the tenant configuration may hold, in clock ticks; all positive.
  const IdleTimeouts: Set[int]
  // The last value of the cache clock.
  const MaxTime: int

  // The session cache. A record's value is the opaque constant "session"; nothing reads it.
  import cacheStore(Keys = SessionIds, Values = Set("session"), Ttls = IdleTimeouts, MaxTime = MaxTime) as C from "./cache"

  // The tenant configuration; its idle timeout is the time to live of a new session.
  import tenantConfiguration(IdleTimeouts = IdleTimeouts) as T from "./configuration"

  // What the request carries.
  type RequestedId =
    | NoSessionId
    | SessionIdPresent(SessionId)

  // Where the verification is.
  type Phase =
    | Received
    | IdRead
    | Answered

  // What verifying a session can answer. server.qnt imports this type as the answer its verifySession takes.
  type SessionResult =
    | SessionAvailable
    | NoSession

  // The verification's answer, Pending until the lookup answers.
  type VerifyResult =
    | Pending
    | Answer(SessionResult)

  // The latest environment step, for bookkeeping, read only by properties: what a session was created under, or the
  // cache just before a configuration change.
  type EnvironmentStep =
    | Other
    | Established({ timeoutInEffect: int })
    | ConfigurationChanged({ recordsBefore: str -> C::Record, nowBefore: int })

  // What the request carries. Fixed at init.
  var request: RequestedId
  // What was read from the request.
  var sessionId: RequestedId
  var phase: Phase
  var result: VerifyResult
  var lastEnvironmentStep: EnvironmentStep

  // When each step may happen.
  val canReadSessionId = phase == Received
  val canLookupSession = phase == IdRead
  val canChangeEnvironment = phase != Answered

  // The cache's variables keep their values.
  action cacheUnchanged = all {
    C::records' = C::records,
    C::now' = C::now,
    C::answer' = C::answer,
    C::lastOp' = C::lastOp,
  }

  // Session verification's own variables keep their values.
  action sessionUnchanged = all {
    request' = request,
    sessionId' = sessionId,
    phase' = phase,
    result' = result,
  }

  // Starts verification of a request with the given id, over an empty cache. Tests call this with fixed values.
  action initWith(requested: RequestedId): bool = all {
    request' = requested,
    sessionId' = NoSessionId,
    phase' = Received,
    result' = Pending,
    lastEnvironmentStep' = Other,
    C::init,
    T::init,
  }

  action init = {
    nondet requested = Set(NoSessionId).union(SessionIds.map(id => SessionIdPresent(id))).oneOf()
    initWith(requested)
  }

  // The node reads the session id from the request.
  action readSessionId = all {
    canReadSessionId,
    request' = request,
    sessionId' = request,
    phase' = IdRead,
    result' = result,
    lastEnvironmentStep' = Other,
    cacheUnchanged,
    T::unchanged,
  }

  // The node looks the id up in the session cache with one read. A live record answers SessionAvailable; a missing or
  // expired one, or no id, answers NoSession.
  action lookupSession = all {
    canLookupSession,
    request' = request,
    sessionId' = sessionId,
    phase' = Answered,
    lastEnvironmentStep' = Other,
    T::unchanged,
    match sessionId {
      | SessionIdPresent(id) => all {
        C::read(id),
        result' = Answer(
          match C::readAnswer(C::records, C::now, id) {
            | Got(_) => SessionAvailable
            | _ => NoSession
          }
        ),
      }
      | NoSessionId => all {
        cacheUnchanged,
        result' = Answer(NoSession),
      }
    },
  }

  // The cache's clock moves forward while verification is unanswered.
  action clockTicks = all {
    canChangeEnvironment,
    sessionUnchanged,
    lastEnvironmentStep' = Other,
    T::unchanged,
    C::tick,
  }

  // Another request or node establishes the session `id`.
  action sessionEstablishedElsewhere(id: SessionId): bool = all {
    canChangeEnvironment,
    sessionUnchanged,
    lastEnvironmentStep' = Established({ timeoutInEffect: T::policy.idleTimeout }),
    T::unchanged,
    C::createIfAbsent(id, "session", T::policy.idleTimeout),
  }

  // Another request or node ends the session `id`.
  action sessionEndedElsewhere(id: SessionId): bool = all {
    canChangeEnvironment,
    sessionUnchanged,
    lastEnvironmentStep' = Other,
    T::unchanged,
    C::delete(id),
  }

  // An operator replaces the tenant configuration with idle timeout `t`; the cache is not touched.
  action configurationChanged(t: int): bool = all {
    canChangeEnvironment,
    sessionUnchanged,
    cacheUnchanged,
    lastEnvironmentStep' = ConfigurationChanged({ recordsBefore: C::records, nowBefore: C::now }),
    T::change(t),
  }

  // The world around the request changes until verification answers.
  action environment = {
    nondet id = SessionIds.oneOf()
    nondet t = IdleTimeouts.oneOf()
    any {
      clockTicks,
      configurationChanged(t),
      sessionEstablishedElsewhere(id),
      sessionEndedElsewhere(id),
    }
  }

  // The verification is over; nothing changes, the cache included.
  action finished = all {
    phase == Answered,
    sessionUnchanged,
    lastEnvironmentStep' = lastEnvironmentStep,
    cacheUnchanged,
    T::unchanged,
  }

  action step = any {
    readSessionId,
    lookupSession,
    environment,
    finished,
  }

  // technical: the request is answered exactly when the result is no longer Pending.
  invariant answeredOnlyWithResult = (phase == Answered) iff (result != Pending)

  // technical: once answered, a request with an id read the cache for it, and the result is SessionAvailable exactly
  // when the record was live at that read; a request without an id is answered NoSession.
  invariant availableOnlyWhenLive =
    phase == Answered implies match request {
      | SessionIdPresent(id) =>
        and {
          C::lastOp.op == C::Read(id),
          (result == Answer(SessionAvailable)) iff C::live(C::lastOp.recordsBefore, C::lastOp.nowBefore, id),
        }
      | NoSessionId => result == Answer(NoSession)
    }

  // PREETS-SESSION-008 AC2: a session established at an environment step is created with the idle timeout in effect at
  // that step.
  invariant creationUsesCurrentTimeout =
    match lastEnvironmentStep {
      | Established(e) =>
        match C::lastOp.op {
          | CreateIfAbsent(c) => and { c.ttl == e.timeoutInEffect, e.timeoutInEffect == T::policy.idleTimeout }
          | _ => false
        }
      | _ => true
    }

  // PREETS-SESSION-008 AC4 (partial): a configuration change leaves the cache as it was, so it revives no session.
  invariant noRevivalByConfigurationChange =
    match lastEnvironmentStep {
      | ConfigurationChanged(b) =>
        and {
          C::records == b.recordsBefore,
          C::now == b.nowBefore,
          SessionIds.forall(id => C::live(C::records, C::now, id) implies C::live(b.recordsBefore, b.nowBefore, id)),
        }
      | _ => true
    }

  // technical: a configuration change leaves every stored deadline as it was.
  invariant unrefreshedSessionKeepsDeadline =
    match lastEnvironmentStep {
      | ConfigurationChanged(b) =>
        SessionIds.forall(id => C::records.get(id).expiresAt == b.recordsBefore.get(id).expiresAt)
      | _ => true
    }

  // technical: a request whose id is live in the cache at the lookup is answered SessionAvailable.
  observation sessionFound = phase == Answered and result == Answer(SessionAvailable)

  // technical: a request whose id has no stored record at the lookup is answered NoSession.
  observation unknownSessionRefused =
    phase == Answered and result == Answer(NoSession) and match request {
      | SessionIdPresent(id) => C::lastOp.recordsBefore.get(id) == C::Empty
      | NoSessionId => false
    }

  // technical: a request whose id has a stored but expired record at the lookup is answered NoSession.
  observation expiredSessionRefused =
    phase == Answered and result == Answer(NoSession) and match request {
      | SessionIdPresent(id) => C::lastOp.recordsBefore.get(id) != C::Empty
      | NoSessionId => false
    }

  // technical: a session found at the lookup outlives what the current timeout would give from now, so it was created
  // under a larger timeout.
  observation sessionOutlivesDecrease =
    phase == Answered and result == Answer(SessionAvailable) and match request {
      | SessionIdPresent(id) =>
        and {
          C::lastOp.recordsBefore.get(id) != C::Empty,
          C::lastOp.recordsBefore.get(id).expiresAt > C::lastOp.nowBefore + T::policy.idleTimeout,
        }
      | NoSessionId => false
    }

  // technical: a stored but expired record is refused after the idle timeout was increased.
  observation expiredAfterIncreaseRefused = expiredSessionRefused and T::timeoutIncreased

  // technical: a request that carries no session id is answered NoSession.
  observation missingSessionRefused =
    phase == Answered and result == Answer(NoSession) and request == NoSessionId

  // A live session is found.
  run sessionFoundTest =
    initWith(SessionIdPresent("s1"))
      .then(sessionEstablishedElsewhere("s1"))
      .then(readSessionId)
      .then(lookupSession)
      .expect(phase == Answered and result == Answer(SessionAvailable))

  // An id never created is refused.
  run unknownSessionRefusedTest =
    initWith(SessionIdPresent("s2"))
      .then(sessionEstablishedElsewhere("s1"))
      .then(readSessionId)
      .then(lookupSession)
      .expect(phase == Answered and result == Answer(NoSession))

  // A request with no id is refused, even when another session is live.
  run missingSessionRefusedTest =
    initWith(NoSessionId)
      .then(sessionEstablishedElsewhere("s2"))
      .then(readSessionId)
      .then(lookupSession)
      .expect(phase == Answered and result == Answer(NoSession))

  // A session is refused once the idle timeout of 2 ticks has passed.
  run expiredSessionRefusedTest =
    initWith(SessionIdPresent("s1"))
      .then(configurationChanged(2))
      .then(sessionEstablishedElsewhere("s1"))
      .then(clockTicks)
      .then(clockTicks)
      .then(readSessionId)
      .then(lookupSession)
      .expect(phase == Answered and result == Answer(NoSession))

  // A session created under the timeout in effect is refused after that many ticks, even if a larger one held earlier.
  run creationUsesCurrentTimeoutTest =
    initWith(SessionIdPresent("s1"))
      .then(configurationChanged(2))
      .then(configurationChanged(1))
      .then(sessionEstablishedElsewhere("s1"))
      .then(clockTicks)
      .then(readSessionId)
      .then(lookupSession)
      .expect(phase == Answered and result == Answer(NoSession))

  // A session keeps its deadline when the timeout is later decreased.
  run existingSessionKeepsDeadlineTest =
    initWith(SessionIdPresent("s1"))
      .then(configurationChanged(2))
      .then(sessionEstablishedElsewhere("s1"))
      .then(configurationChanged(1))
      .then(clockTicks)
      .then(readSessionId)
      .then(lookupSession)
      .expect(phase == Answered and result == Answer(SessionAvailable))

  // A session that expired is still refused after the timeout is increased: the change does not revive it.
  run increaseAfterExpiryRefusedTest =
    initWith(SessionIdPresent("s1"))
      .then(configurationChanged(1))
      .then(sessionEstablishedElsewhere("s1"))
      .then(clockTicks)
      .then(configurationChanged(2))
      .then(readSessionId)
      .then(lookupSession)
      .expect(phase == Answered and result == Answer(NoSession))

  // A session that ends between the id read and the lookup is refused.
  run loggedOutBetweenReadAndLookupTest =
    initWith(SessionIdPresent("s1"))
      .then(sessionEstablishedElsewhere("s1"))
      .then(readSessionId)
      .then(sessionEndedElsewhere("s1"))
      .then(lookupSession)
      .expect(phase == Answered and result == Answer(NoSession))

  // The environment stops once verification has answered.
  run environmentStopsAfterAnswerTest =
    initWith(SessionIdPresent("s1"))
      .then(readSessionId)
      .then(lookupSession)
      .then(environment)
      .fail()
}

// Session verification checked on its own, over two session ids.
module session {
  import sessionVerification(SessionIds = Set("s1", "s2"), IdleTimeouts = Set(1, 2), MaxTime = 3).* from "./session"
}
