// The server at its highest level: how a server node coordinates one request, from receiving it to sending its
// response.
//
// Server nodes keep no state between requests, so the model follows a single request. The node asks two questions in
// order, and either answer can end the request early:
//   1. Verify the session. No session means an Unauthorized response.
//   2. Match a route. No route means a NotFound response.
// A request that passes both gets the matched route's response.
//
// Each question is one action, and the collaborator's answer is its parameter. Session verification is composed: the
// server runs session.qnt's steps while the request waits, and verifySession takes only the answer they reached. A
// route's answer is still picked nondeterministically, standing in for the router until a model of it exists. Every
// action matches its answer exhaustively, so a new answer stops this model typechecking until the server decides what
// to do with it.
//
// Covers: the order of the two questions, the response each answer leads to, and session verification through
// session.qnt.
// Assumes: session.qnt's guarantees: verification ends with exactly one SessionResult.
// Leaves out: how a session is created (including tenant resolution, part of session bootstrapping), which happens at
// login and never while verifying a request; what a route does with the request (including input validation and
// handling); what session.qnt leaves out; concurrency between requests.
// Cites: no requirement yet. Every property is technical.
module server {
  import basicSpells.* from "./spells/basicSpells"
  // Session verification, over two session ids. The instance keeps its state apart from the server's, under `S::`.
  import sessionVerification(SessionIds = Set("s1", "s2"), IdleTimeouts = Set(1, 2), MaxTime = 3) as S from "./session"

  // Where the request is in its coordination.
  type Phase =
    | Received
    | SessionEstablished
    | Routed
    | Responded

  // What matching a route can answer.
  type RouteResult =
    | RouteMatched
    | NoRoute

  // What the node has learned about the request's session.
  type SessionCheck =
    | Unchecked
    | Established
    | Refused

  // The response the request gets. Pending until the node sends one.
  type Response =
    | Pending
    | Unauthorized
    | NotFound
    | RouteResponse

  var phase: Phase
  var session: SessionCheck
  var response: Response
  // How many coordination steps the request has taken.
  var steps: int

  // The most coordination steps a request may take before it is answered: session, route, response.
  pure val MaxCoordinationSteps = 3

  // Whether session verification has reached its answer.
  val sessionAnswered = S::phase == S::Answered

  // When each step of the request may happen, so noDeadEnd can check them in one place. An action may add conditions
  // of session verification's own (its step guards, S::finished, the answer it reached); the deadlock gate covers those.
  val canTakeSessionStep = phase == Received and not(sessionAnswered)
  val canVerifySession = phase == Received and sessionAnswered
  val canMatchRoute = phase == SessionEstablished
  val canSendRouteResponse = phase == Routed

  // The node receives the request. Tests start from this with session.qnt's initWith.
  action receive = all {
    phase' = Received,
    session' = Unchecked,
    response' = Pending,
    steps' = 0,
  }

  action init = all {
    S::init,
    receive,
  }

  // Session verification takes one of its steps while the request waits for its answer. It is not a coordination step.
  action sessionStep = all {
    canTakeSessionStep,
    any {
      S::readSessionId,
      S::lookupSession,
      S::environment,
    },
    phase' = phase,
    session' = session,
    response' = response,
    steps' = steps,
  }

  // The node takes session verification's answer. Without a session, the request is answered as Unauthorized. From
  // here on session verification is over, so every server action keeps its state with S::finished.
  action verifySession(result: S::SessionResult): bool = all {
    canVerifySession,
    S::result == S::Answer(result),
    S::finished,
    steps' = steps + 1,
    match result {
      | SessionAvailable => all {
        phase' = SessionEstablished,
        session' = Established,
        response' = response,
      }
      | NoSession => all {
        phase' = Responded,
        session' = Refused,
        response' = Unauthorized,
      }
    },
  }

  // The node matches the request to a route. Without one, the request is answered as NotFound.
  action matchRoute(result: RouteResult): bool = all {
    canMatchRoute,
    S::finished,
    session' = session,
    steps' = steps + 1,
    match result {
      | RouteMatched => all {
        phase' = Routed,
        response' = response,
      }
      | NoRoute => all {
        phase' = Responded,
        response' = NotFound,
      }
    },
  }

  // The node sends the matched route's response.
  action sendRouteResponse = all {
    canSendRouteResponse,
    S::finished,
    phase' = Responded,
    session' = session,
    response' = RouteResponse,
    steps' = steps + 1,
  }

  // The request is over; nothing changes.
  action finished = all {
    phase == Responded,
    S::finished,
    phase' = phase,
    session' = session,
    response' = response,
    steps' = steps,
  }

  action step = any {
    sessionStep,
    nondet result = Set(S::SessionAvailable, S::NoSession).oneOf()
    verifySession(result),
    nondet result = Set(RouteMatched, NoRoute).oneOf()
    matchRoute(result),
    sendRouteResponse,
    finished,
  }

  // The guards above cover every phase before Responded. This checks the guard values only. An action with an extra
  // condition, or one left out of `step`, can still strand a request; the deadlock gate catches that, because a
  // stranded request is a reachable state with no next step.
  val noDeadEnd =
    phase == Responded or canTakeSessionStep or canVerifySession or canMatchRoute or canSendRouteResponse

  // A request is finished exactly when a response has been sent.
  val finishedOnlyWhenSent = (phase == Responded) iff (response != Pending)

  // A request never takes more coordination steps than the budget, so its coordination cannot loop. Session steps,
  // environment steps included, are neither counted nor bounded: sessions may be established and ended elsewhere any
  // number of times while verification waits.
  val withinStepBudget = steps <= MaxCoordinationSteps

  // technical: every request gets a response. An unanswered request can always take a step (noDeadEnd here, and the
  // deadlock gate for the actions themselves); it cannot take more than MaxCoordinationSteps of them, so within that
  // budget it is finished; and it is finished only once a response has been sent.
  invariant everyRequestAnswered = noDeadEnd and finishedOnlyWhenSent and withinStepBudget

  // technical: only a request with a session reaches a route, so a request without one is never routed and never gets
  // a route's response.
  invariant routeOnlyWithSession =
    (phase == Routed or response == RouteResponse or response == NotFound) implies session == Established

  // technical: a request with a session and a route gets the route's response.
  observation routeResponseSent = phase == Responded and response == RouteResponse

  // technical: a request without a session is answered as Unauthorized.
  observation unauthorizedSent = phase == Responded and response == Unauthorized

  // technical: a request with a session but no route is answered as NotFound.
  observation notFoundSent = phase == Responded and response == NotFound

  // The session "s1" is established elsewhere while the request waits; the server's own state does not change.
  action sessionEstablishedElsewhere = all {
    S::sessionEstablishedElsewhere("s1"),
    phase' = phase,
    session' = session,
    response' = response,
    steps' = steps,
  }

  // Tests pin session verification's steps, because sessionStep also lets the environment move.
  action sessionReads = all {
    S::readSessionId,
    phase' = phase,
    session' = session,
    response' = response,
    steps' = steps,
  }

  action sessionLooksUp = all {
    S::lookupSession,
    phase' = phase,
    session' = session,
    response' = response,
    steps' = steps,
  }

  // A request whose session id is in the cache, with a route, gets the route's response.
  run routeResponseTest =
    all { S::initWith(S::SessionIdPresent("s1")), receive }
      .then(sessionEstablishedElsewhere)
      .then(sessionReads)
      .then(sessionLooksUp)
      .then(verifySession(S::SessionAvailable))
      .then(matchRoute(RouteMatched))
      .then(sendRouteResponse)
      .expect(phase == Responded and response == RouteResponse)

  // A request without a session id is answered as Unauthorized before any route is matched.
  run unauthorizedTest =
    all { S::initWith(S::NoSessionId), receive }
      .then(sessionReads)
      .then(sessionLooksUp)
      .then(verifySession(S::NoSession))
      .expect(phase == Responded and response == Unauthorized)

  // A request whose session id is in the cache, with no route, is answered as NotFound.
  run notFoundTest =
    all { S::initWith(S::SessionIdPresent("s1")), receive }
      .then(sessionEstablishedElsewhere)
      .then(sessionReads)
      .then(sessionLooksUp)
      .then(verifySession(S::SessionAvailable))
      .then(matchRoute(NoRoute))
      .expect(phase == Responded and response == NotFound)

  // verifySession cannot take an answer session verification did not reach: an id missing from the cache is never
  // SessionAvailable.
  run cacheMissNotAvailableTest =
    all { S::initWith(S::SessionIdPresent("s2")), receive }
      .then(sessionEstablishedElsewhere)
      .then(sessionReads)
      .then(sessionLooksUp)
      .then(verifySession(S::SessionAvailable))
      .fail()

  // Nor the other way: an id in the cache is never refused.
  run cacheHitNotRefusedTest =
    all { S::initWith(S::SessionIdPresent("s1")), receive }
      .then(sessionEstablishedElsewhere)
      .then(sessionReads)
      .then(sessionLooksUp)
      .then(verifySession(S::NoSession))
      .fail()
}
