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
// Leaves out: how a session is found or created (including tenant resolution, part of session bootstrapping), what a
// route does with the request (including input validation and handling), session storage failures, timeouts, and
// concurrency between requests.
// Cites: no requirement yet. Every property is technical.
module server {
  // Where the request is in its coordination.
  type Phase =
    | Received
    | SessionEstablished
    | Routed
    | Responded

  // What finding or creating a session can answer.
  type SessionResult =
    | SessionAvailable
    | NoSession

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

  // When each question, and the final response, may happen. The actions and the invariants share these.
  val canVerifySession = phase == Received
  val canMatchRoute = phase == SessionEstablished
  val canSendRouteResponse = phase == Routed

  action init = all {
    phase' = Received,
    session' = Unchecked,
    response' = Pending,
  }

  // The node finds or creates a session. Without one, the request is answered as Unauthorized.
  action verifySession(result: SessionResult): bool = all {
    canVerifySession,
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
  }

  // The request is over; nothing changes.
  action finished = all {
    phase == Responded,
    phase' = phase,
    session' = session,
    response' = response,
  }

  action step = any {
    nondet result = Set(SessionAvailable, NoSession).oneOf()
    verifySession(result),
    nondet result = Set(RouteMatched, NoRoute).oneOf()
    matchRoute(result),
    sendRouteResponse,
    finished,
  }

  // technical: every request gets a response. Until it is answered, a request always has a next step, and it is
  // finished exactly when a response has been sent.
  invariant everyRequestAnswered =
    (phase == Responded or canVerifySession or canMatchRoute or canSendRouteResponse)
      and ((phase == Responded) iff (response != Pending))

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
