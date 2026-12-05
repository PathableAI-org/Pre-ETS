// How a server node verifies a request's session: the step behind `verifySession` in server.qnt.
//
// The node reads the session id from the request, then looks it up in the session cache. A hit answers
// SessionAvailable. A miss answers NoSession, and a request that carries no session id is a miss.
//
// Assumes: the request and the session cache are fixed when verification starts, and the cache answers every lookup.
// Guarantees: verification ends with exactly one answer of SessionResult, which server.qnt's `verifySession` takes.
// SessionAvailable only when the request carried an id that is in the cache; the cache is never written.
//
// sessionVerification is parameterised by the session ids it draws from. server.qnt instantiates it, so its state
// stays apart from the server's; the `session` module at the end instantiates it to check this model on its own.
//
// Covers: reading the session id and the cache lookup, with a hit, an unknown id, and a missing id.
// Leaves out: creating a session, tenant resolution, session expiry and renewal, cache failures and timeouts, and
// concurrency between requests.
// Cites: no requirement yet. Every property is technical.
module sessionVerification {
  // The identity of a session.
  type SessionId = str

  // The session ids the model draws from: enough for a hit and an unknown id.
  const SessionIds: Set[SessionId]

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
  // The ids in the session cache. Fixed at init and never written.
  var cache: Set[SessionId]
  // The cache as it was at init: bookkeeping only, so cacheOnlyRead can compare against it.
  var initialCache: Set[SessionId]
  // What was read from the request.
  var sessionId: RequestedId
  var phase: Phase
  var result: VerifyResult

  // Whether a request's id, if any, is in the cache.
  pure def isHit(requested: RequestedId, ids: Set[SessionId]): bool =
    match requested {
      | SessionIdPresent(id) => ids.contains(id)
      | NoSessionId => false
    }

  // When each step may happen.
  val canReadSessionId = phase == Received
  val canLookupSession = phase == IdRead

  // Starts verification of a request with the given id and cache. Tests call this with fixed values.
  action initWith(requested: RequestedId, ids: Set[SessionId]): bool = all {
    request' = requested,
    cache' = ids,
    initialCache' = ids,
    sessionId' = NoSessionId,
    phase' = Received,
    result' = Pending,
  }

  action init = {
    nondet requested = Set(NoSessionId).union(SessionIds.map(id => SessionIdPresent(id))).oneOf()
    nondet ids = SessionIds.powerset().oneOf()
    initWith(requested, ids)
  }

  // The node reads the session id from the request.
  action readSessionId = all {
    canReadSessionId,
    request' = request,
    cache' = cache,
    initialCache' = initialCache,
    sessionId' = request,
    phase' = IdRead,
    result' = result,
  }

  // The node looks the id up in the session cache. A hit answers SessionAvailable; a miss, or no id, answers NoSession.
  action lookupSession = all {
    canLookupSession,
    request' = request,
    cache' = cache,
    initialCache' = initialCache,
    sessionId' = sessionId,
    phase' = Answered,
    result' = Answer(if (isHit(sessionId, cache)) SessionAvailable else NoSession),
  }

  // The verification is over; nothing changes.
  action finished = all {
    phase == Answered,
    request' = request,
    cache' = cache,
    initialCache' = initialCache,
    sessionId' = sessionId,
    phase' = phase,
    result' = result,
  }

  action step = any {
    readSessionId,
    lookupSession,
    finished,
  }

  // technical: the request is answered exactly when the result is no longer Pending.
  invariant answeredOnlyWithResult = (phase == Answered) iff (result != Pending)

  // technical: once answered, the result is SessionAvailable exactly when the request carried an id that is in the cache.
  invariant availableOnlyOnHit =
    phase == Answered implies (
      (result == Answer(SessionAvailable)) iff match request {
        | SessionIdPresent(id) => cache.contains(id)
        | NoSessionId => false
      }
    )

  // technical: verification never changes the cache.
  invariant cacheOnlyRead = cache == initialCache

  // technical: a request whose id is in the cache is answered SessionAvailable.
  observation sessionFound = phase == Answered and result == Answer(SessionAvailable)

  // technical: a request whose id is not in the cache is answered NoSession.
  observation unknownSessionRefused =
    phase == Answered and result == Answer(NoSession) and request != NoSessionId

  // technical: a request that carries no session id is answered NoSession.
  observation missingSessionRefused =
    phase == Answered and result == Answer(NoSession) and request == NoSessionId

  // An id in the cache is a hit.
  run sessionFoundTest =
    initWith(SessionIdPresent("s1"), Set("s1"))
      .then(readSessionId)
      .then(lookupSession)
      .expect(phase == Answered and result == Answer(SessionAvailable))

  // An id not in the cache is a miss.
  run unknownSessionRefusedTest =
    initWith(SessionIdPresent("s2"), Set("s1"))
      .then(readSessionId)
      .then(lookupSession)
      .expect(phase == Answered and result == Answer(NoSession))

  // A request with no id is a miss, even when the cache holds ids.
  run missingSessionRefusedTest =
    initWith(NoSessionId, Set("s1", "s2"))
      .then(readSessionId)
      .then(lookupSession)
      .expect(phase == Answered and result == Answer(NoSession))
}

// Session verification checked on its own, over two session ids.
module session {
  import sessionVerification(SessionIds = Set("s1", "s2")).* from "./session"
}
