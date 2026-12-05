// How a server node verifies a request's session: the step behind `verifySession` in server.qnt.
//
// The node reads the session id from the request, then looks it up in the session cache, which is the cacheStore
// model (cache.qnt) as a nested instance. The lookup is one atomic cache read. A live record answers SessionAvailable.
// A missing or expired record answers NoSession, and a request that carries no session id answers NoSession without
// touching the cache. Sessions appear, end and expire only through environment steps and the cache's clock.
//
// Assumes: cacheStore's guarantees: its operations are atomic, an expired record is absent, and the cache clock is the
// only time source. IdleTtl is fixed for a run, standing in for tenant configuration. The request is fixed when
// verification starts.
// Guarantees: verification ends with exactly one answer of SessionResult, which server.qnt's `verifySession` takes.
// SessionAvailable only when the request carried an id whose record was live in the cache at the lookup step; the
// answer reflects the cache at that step. Verification never writes the cache.
//
// sessionVerification is parameterised by the session ids it draws from, the idle timeout and the last clock value.
// server.qnt instantiates it, so its state stays apart from the server's; the `session` module at the end
// instantiates it to check this model on its own.
//
// Covers: reading the session id and the cache lookup, with a live session, an unknown id, an expired session, a
// missing id, and a session that is established or ended elsewhere, or expires, before the lookup.
// Leaves out: renewal at the gate, the tenant check, the clock-skew `expired` outcome, cache unavailability, environment
// `touch` (renewal elsewhere), creating a session beyond the environment step, and concurrency between requests.
// Cites: no requirement yet. Every property is technical.
module sessionVerification {
  // The identity of a session.
  type SessionId = str

  // The session ids the model draws from: enough for a live session and an unknown id.
  const SessionIds: Set[SessionId]
  // The idle timeout, fixed for a run; a placeholder until a later configuration model.
  const IdleTtl: int
  // The last value of the cache clock.
  const MaxTime: int

  // The session cache. A record's value is the opaque constant "session"; nothing reads it.
  import cacheStore(Keys = SessionIds, Values = Set("session"), Ttls = Set(IdleTtl), MaxTime = MaxTime) as C from "./cache"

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

  // What the request carries. Fixed at init.
  var request: RequestedId
  // What was read from the request.
  var sessionId: RequestedId
  var phase: Phase
  var result: VerifyResult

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
    C::init,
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
    cacheUnchanged,
  }

  // The node looks the id up in the session cache with one read. A live record answers SessionAvailable; a missing or
  // expired one, or no id, answers NoSession.
  action lookupSession = all {
    canLookupSession,
    request' = request,
    sessionId' = sessionId,
    phase' = Answered,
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
    C::tick,
  }

  // Another request or node establishes the session `id`.
  action sessionEstablishedElsewhere(id: SessionId): bool = all {
    canChangeEnvironment,
    sessionUnchanged,
    C::createIfAbsent(id, "session", IdleTtl),
  }

  // Another request or node ends the session `id`.
  action sessionEndedElsewhere(id: SessionId): bool = all {
    canChangeEnvironment,
    sessionUnchanged,
    C::delete(id),
  }

  // The world around the request changes until verification answers.
  action environment = {
    nondet id = SessionIds.oneOf()
    any {
      clockTicks,
      sessionEstablishedElsewhere(id),
      sessionEndedElsewhere(id),
    }
  }

  // The verification is over; nothing changes, the cache included.
  action finished = all {
    phase == Answered,
    sessionUnchanged,
    cacheUnchanged,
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

  // A session is refused once IdleTtl ticks have passed.
  run expiredSessionRefusedTest =
    initWith(SessionIdPresent("s1"))
      .then(sessionEstablishedElsewhere("s1"))
      .then(clockTicks)
      .then(clockTicks)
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
  import sessionVerification(SessionIds = Set("s1", "s2"), IdleTtl = 2, MaxTime = 3).* from "./session"
}
