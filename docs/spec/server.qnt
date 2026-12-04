// The server at its highest level: a client sends a request and the server answers it with a response.
//
// Covers: requests arriving and each one being answered once.
// Leaves out: what a request asks for, what a response holds, failures, timeouts and concurrency limits.
// Cites: no requirement. This model is a placeholder for the docs/spec tooling and CI.
module server {
  type RequestId = int

  // A bound on the requests in one trace, so exhaustive checks terminate.
  pure val MaxRequests = 3

  // Requests the server has received, and requests it has answered.
  var received: Set[RequestId]
  var responded: Set[RequestId]

  action init = all {
    received' = Set(),
    responded' = Set(),
  }

  // A client sends a new request.
  action receiveRequest = all {
    received.size() < MaxRequests,
    received' = received.union(Set(received.size())),
    responded' = responded,
  }

  // The server answers a request it has not answered yet.
  action sendResponse = {
    val pending = received.exclude(responded)
    all {
      pending.size() > 0,
      nondet id = pending.oneOf()
      all {
        responded' = responded.union(Set(id)),
        received' = received,
      },
    }
  }

  // Every request has been answered and no more arrive.
  action idle = all {
    received.size() == MaxRequests,
    responded == received,
    received' = received,
    responded' = responded,
  }

  action step = any {
    receiveRequest,
    sendResponse,
    idle,
  }

  // technical: the server never responds to a request it did not receive.
  invariant responseFollowsRequest = responded.subseteq(received)

  // technical: some trace reaches a state where every request so far has a response.
  observation allAnswered = received.size() > 0 and responded == received

  // A request that arrives and is answered leaves nothing unanswered.
  run answeredTest = init.then(receiveRequest).then(sendResponse).expect(responded == received)
}
