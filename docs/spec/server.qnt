// The server at its highest level: how a server node coordinates one request, from receiving it to sending its
// response.
//
// Server nodes keep no state between requests, so the model follows a single request. The node asks two questions in
// order, and either answer can end the request early:
//   1. Find or create a session. No session means an Unauthorized response.
//   2. Match a route. No route means a NotFound response.
// A request that passes both gets the matched route's response.
//
// Each question is one action, and the collaborator's answer is its parameter. `step` picks the answer
// nondeterministically, standing in for the collaborator until a model of it exists. The answer types are the seam
// with those future models: every action matches its answer exhaustively, so a new answer stops this model
// typechecking until the server decides what to do with it.
//
// Covers: the order of the two questions and the response each answer leads to.
// Assumes: verifySession's answer is session.qnt's SessionResult, imported from it; session.qnt models session lookup
// (read the session id, look it up in the session cache), and session creation is not modeled yet.
// Leaves out: how a session is created (including tenant resolution, part of session bootstrapping), what a
// route does with the request (including input validation and handling), session storage failures, timeouts, and
// concurrency between requests.
// Cites: no requirement yet. Every property is technical.
module server {
  // What verifying a session can answer. session.qnt owns the type, so an answer it adds stops this model typechecking
  // until the server handles it.
  import session.SessionResult from "./session"
  import session.SessionAvailable from "./session"
  import session.NoSession from "./session"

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

  // When each question, and the final response, may happen. Each coordination action's guard is exactly one of these
  // and nothing more, so noDeadEnd can check the guards in one place.
  val canVerifySession = phase == Received
  val canMatchRoute = phase == SessionEstablished
  val canSendRouteResponse = phase == Routed

  action init = all {
    phase' = Received,
    session' = Unchecked,
    response' = Pending,
    steps' = 0,
  }

  // The node finds or creates a session. Without one, the request is answered as Unauthorized.
  action verifySession(result: SessionResult): bool = all {
    canVerifySession,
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
    phase' = Responded,
    session' = session,
    response' = RouteResponse,
    steps' = steps + 1,
  }

  // The request is over; nothing changes.
  action finished = all {
    phase == Responded,
    phase' = phase,
    session' = session,
    response' = response,
    steps' = steps,
  }

  action step = any {
    nondet result = Set(SessionAvailable, NoSession).oneOf()
    verifySession(result),
    nondet result = Set(RouteMatched, NoRoute).oneOf()
    matchRoute(result),
    sendRouteResponse,
    finished,
  }

  // The guards above cover every phase before Responded. This checks the guard values only. An action with an extra
  // condition, or one left out of `step`, can still strand a request; the deadlock gate catches that, because a
  // stranded request is a reachable state with no next step.
  val noDeadEnd = phase == Responded or canVerifySession or canMatchRoute or canSendRouteResponse

  // A request is finished exactly when a response has been sent.
  val finishedOnlyWhenSent = (phase == Responded) iff (response != Pending)

  // A request never takes more coordination steps than the budget, so it cannot loop.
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

  // A request with a session and a route gets the route's response.
  run routeResponseTest =
    init
      .then(verifySession(SessionAvailable))
      .then(matchRoute(RouteMatched))
      .then(sendRouteResponse)
      .expect(phase == Responded and response == RouteResponse)

  // A request without a session is answered as Unauthorized before any route is matched.
  run unauthorizedTest =
    init
      .then(verifySession(NoSession))
      .expect(phase == Responded and response == Unauthorized)

  // A request with a session but no route is answered as NotFound.
  run notFoundTest =
    init
      .then(verifySession(SessionAvailable))
      .then(matchRoute(NoRoute))
      .expect(phase == Responded and response == NotFound)
}
