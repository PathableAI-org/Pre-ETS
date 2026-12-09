# Session lifetime: can a race between containers keep an ended session alive?

Requests for one session can reach any container of a deployment, and containers act at the same time as each other,
as the shared clock and as the session store becoming unable to answer. This file models those actors and checks
SPEC-SESSION-011, 012, 016 and 017, from the [claim map](README.md#claim-map), across every interleaving within its
bounds. The other claims are rules for the code, in [rules.md](rules.md); this model follows them and checks none of
them.

## What the model holds

The session store holds one record per session: how many ticks of the shared clock remain before its deadline, or no
record at all. A session is valid while its record exists and its deadline is still ahead. Time is kept as that
remaining count, not as clock times, because every claim here only asks whether a deadline is still ahead. The model
then has finitely many states and no last tick, so its check covers any length of time.

The bounds are two containers, two sessions of one tenant and idle timeouts of 1 or 2 ticks. Two containers are the
fewest in which one container's request can read a session and, before it writes, another container's logout or the
shared clock can end that session. Two sessions let a new session be created after an earlier one has ended, so a
creation that brought back an ended session would show. An idle timeout of 2 is the smallest in which a renewal moves
a deadline that was still ahead, and two values let the tenant change its idle timeout while sessions are live. Which
tenant a session belongs to is admission's question, in [session-admission](../session-admission/README.md), so one
tenant is enough here.

A container's request reads its session from the session store, then writes the renewal or the logout, then answers.
The write is conditional: it changes the record only if the session is still valid at that moment, so a request whose
session ended between its read and its write changes nothing. The read and the conditional write are separate steps,
so a container that admitted or logged out on its read alone, or wrote without the condition, would break a claim.

```quint session-lifetime/lifetime.qnt +=
module lifetime {
  pure val Containers: Set[int] = Set(1, 2)
  pure val Sessions: Set[int] = Set(1, 2)
  pure val IdleTimeouts: Set[int] = Set(1, 2)

  type Record = Absent | Held(int)
  type Kind = Renewing | LoggingOut
  type Phase = Free | Arrived | ReadValid | Written
  type Reply = NoReply | Renewed | Ended | Refused | Unanswered
  type Work = {
    phase: Phase,
    kind: Kind,
    session: int,
    idleTimeout: int,
    reply: Reply,
    endedBeforeWrite: bool,
    unansweredAtWrite: bool,
  }
  type Event = NoEvent | Created | CreatedAfterEnd | Admitted | Expired | LoggedOut | RefusedAfterRace
    | AnsweredUnavailable
  type Observed = {
    admittedEnded: bool,
    admittedUnanswered: bool,
    loggedOutValid: bool,
    lastEvent: Event,
  }

  pure val NoWork: Work = {
    phase: Free, kind: Renewing, session: 0, idleTimeout: 0, reply: NoReply, endedBeforeWrite: false,
    unansweredAtWrite: false,
  }
```

The state is the session store's records, whether the store can answer, the tenant's current idle timeout, and each
container's request in flight. `created` and `ended` are history the model observes and never steers by: which
sessions have been created, and which have ended, because the shared clock reached their deadline or a logout's write
removed them. `observed` holds a flag for each claim that some step broke, and the last step worth witnessing.

```quint session-lifetime/lifetime.qnt +=
  var record: int -> Record
  var storeAnswers: bool
  var idleTimeout: int
  var work: int -> Work
  var created: Set[int]
  var ended: Set[int]
  var observed: Observed

  def valid(s: int): bool = match record.get(s) {
    | Held(remaining) => remaining > 0
    | Absent => false
  }

  action init = all {
    record' = Sessions.mapBy(_ => Absent),
    storeAnswers' = true,
    nondet t = IdleTimeouts.oneOf()
    idleTimeout' = t,
    work' = Containers.mapBy(_ => NoWork),
    created' = Set(),
    ended' = Set(),
    observed' = { admittedEnded: false, admittedUnanswered: false, loggedOutValid: false, lastEvent: NoEvent },
  }
```

## Creation

Sign-in is not modeled: creation is one step that writes a new session's record with its deadline one idle timeout
ahead. A new session never takes the place of an earlier one, so creation only ever uses a session that was never
created.

```quint session-lifetime/lifetime.qnt +=
action create(s: int): bool = all {
  not(created.contains(s)),
  storeAnswers,
  record' = record.set(s, Held(idleTimeout)),
  created' = created.union(Set(s)),
  observed' = { ...observed, lastEvent: if (ended.size() > 0) CreatedAfterEnd else Created },
  storeAnswers' = storeAnswers, idleTimeout' = idleTimeout, work' = work, ended' = ended,
}
```

## Requests

A request arrives at a free container for a session the browser holds, which may since have ended, and takes the
tenant's idle timeout as tenant resolution gave it. A renewing request stands for every request admission sees; a
logging-out request is a logout.

```quint session-lifetime/lifetime.qnt +=
action arrive(c: int, k: Kind, s: int): bool = all {
  work.get(c).phase == Free,
  created.contains(s),
  work' = work.set(c, { ...NoWork, phase: Arrived, kind: k, session: s, idleTimeout: idleTimeout }),
  observed' = { ...observed, lastEvent: NoEvent },
  record' = record, storeAnswers' = storeAnswers, idleTimeout' = idleTimeout, created' = created, ended' = ended,
}
```

The read finds the session valid, finds it not valid and refuses the request, or gets no answer from the session store.

```quint session-lifetime/lifetime.qnt +=
action read(c: int): bool = all {
  val w = work.get(c)
  all {
    w.phase == Arrived,
    work' = work.set(c,
      if (not(storeAnswers)) { ...w, phase: Written, reply: Unanswered }
      else if (valid(w.session)) { ...w, phase: ReadValid }
      else { ...w, phase: Written, reply: Refused }),
  },
  observed' = { ...observed, lastEvent: NoEvent },
  record' = record, storeAnswers' = storeAnswers, idleTimeout' = idleTimeout, created' = created, ended' = ended,
}
```

The write is one step in the session store, and changes the record only if the session is still valid then. A renewal
moves the deadline one idle timeout ahead, the one the request took, which may be shorter than what remained. A logout
removes the record, and the session has ended. A session that ended after the read is refused here, with no change.

```quint session-lifetime/lifetime.qnt +=
action write(c: int): bool = all {
  val w = work.get(c)
  val s = w.session
  val stillValid = storeAnswers and valid(s)
  all {
    w.phase == ReadValid,
    record' =
      if (not(stillValid)) record
      else if (w.kind == Renewing) record.set(s, Held(w.idleTimeout))
      else record.set(s, Absent),
    ended' = if (stillValid and w.kind == LoggingOut) ended.union(Set(s)) else ended,
    work' = work.set(c, {
      ...w,
      phase: Written,
      reply:
        if (not(storeAnswers)) Unanswered
        else if (not(stillValid)) Refused
        else if (w.kind == Renewing) Renewed
        else Ended,
      endedBeforeWrite: ended.contains(s),
      unansweredAtWrite: not(storeAnswers),
    }),
    observed' = { ...observed, lastEvent: if (storeAnswers and not(stillValid)) RefusedAfterRace else NoEvent },
  },
  storeAnswers' = storeAnswers, idleTimeout' = idleTimeout, created' = created,
}
```

The container answers from the reply. A renewing request whose renewal was written is admitted; a logout whose write
removed the record reports success; a request the session store did not answer is admitted to nothing, and its answer
is the one in [rules.md](rules.md#when-the-session-store-cannot-answer). Each claim's flag records a step that broke it.

```quint session-lifetime/lifetime.qnt +=
action respond(c: int): bool = all {
  val w = work.get(c)
  val admitted = w.kind == Renewing and w.reply == Renewed
  val loggedOut = w.kind == LoggingOut and w.reply == Ended
  all {
    w.phase == Written,
    work' = work.set(c, NoWork),
    observed' = {
      // SPEC-SESSION-012
      admittedEnded: observed.admittedEnded or (admitted and w.endedBeforeWrite),
      // SPEC-SESSION-017
      admittedUnanswered: observed.admittedUnanswered or (admitted and w.unansweredAtWrite),
      // SPEC-SESSION-016
      loggedOutValid: observed.loggedOutValid or (loggedOut and valid(w.session)),
      lastEvent:
        if (admitted) Admitted
        else if (loggedOut) LoggedOut
        else if (w.reply == Unanswered) AnsweredUnavailable
        else NoEvent,
    },
  },
  record' = record, storeAnswers' = storeAnswers, idleTimeout' = idleTimeout, created' = created, ended' = ended,
}
```

## The shared clock, the session store and the tenant

A tick of the shared clock brings every deadline one tick closer. A session whose deadline it reaches has ended. The
session store may keep an expired record for a while and drop it at any later step, so validity never rests on the
record being gone.

```quint session-lifetime/lifetime.qnt +=
  action tick: bool = all {
    record' = record.keys().mapBy(s => match record.get(s) {
      | Held(remaining) => Held(if (remaining > 0) remaining - 1 else 0)
      | Absent => Absent
    }),
    ended' = ended.union(record.keys().filter(s => record.get(s) == Held(1))),
    observed' = {
      ...observed,
      lastEvent: if (record.keys().exists(s => record.get(s) == Held(1))) Expired else NoEvent,
    },
    storeAnswers' = storeAnswers, idleTimeout' = idleTimeout, work' = work, created' = created,
  }

  action drop(s: int): bool = all {
    record.get(s) == Held(0),
    record' = record.set(s, Absent),
    observed' = { ...observed, lastEvent: NoEvent },
    storeAnswers' = storeAnswers, idleTimeout' = idleTimeout, work' = work, created' = created, ended' = ended,
  }
```

The session store can stop answering and answer again at any step, and keeps its records across. An operator can change
the tenant's idle timeout at any step; it reaches a session only through the next renewal that takes it.

```quint session-lifetime/lifetime.qnt +=
  action setStoreAnswers(b: bool): bool = all {
    storeAnswers != b,
    storeAnswers' = b,
    observed' = { ...observed, lastEvent: NoEvent },
    record' = record, idleTimeout' = idleTimeout, work' = work, created' = created, ended' = ended,
  }

  action changeIdleTimeout(t: int): bool = all {
    idleTimeout != t,
    idleTimeout' = t,
    observed' = { ...observed, lastEvent: NoEvent },
    record' = record, storeAnswers' = storeAnswers, work' = work, created' = created, ended' = ended,
  }

  action step = {
    nondet c = Containers.oneOf()
    nondet s = Sessions.oneOf()
    nondet k = Set(Renewing, LoggingOut).oneOf()
    nondet t = IdleTimeouts.oneOf()
    nondet b = Set(true, false).oneOf()
    any {
      create(s), arrive(c, k, s), read(c), write(c), respond(c), tick, drop(s), setStoreAnswers(b),
      changeIdleTimeout(t),
    }
  }
```

## Claims

SPEC-SESSION-011 is a state invariant: no session that has ended, by the clock or by a logout, is valid. Nothing that
renews, creates or changes the idle timeout reads `ended`, so the invariant fails if any of them can make an ended
session's deadline lie ahead again.

```quint session-lifetime/lifetime.qnt +=
// SPEC-SESSION-011
invariant endedNeverValidAgain = ended.forall(s => not(valid(s)))
```

SPEC-SESSION-012, 016 and 017 are flags the container's answer sets. A request is admitted under an ended session when
its session had ended before the write that admitted it; a logout reports success while its session is still valid;
a request is admitted while the session store could not answer its write.

```quint session-lifetime/lifetime.qnt +=
  // SPEC-SESSION-012
  invariant admittedOnlyWhileValid = not(observed.admittedEnded)

  // SPEC-SESSION-016
  invariant logoutSuccessEndsSession = not(observed.loggedOutValid)

  // SPEC-SESSION-017
  invariant noAdmissionWithoutStore = not(observed.admittedUnanswered)
```

## Witnesses

Each observation is a state some trace must reach, so the invariants are not passing over states that never happen: a
request admitted and its session renewed; a session expired by the clock; a logout that succeeded; a request whose
session ended between its read and its write, refused at the write; a request the session store did not answer; and a
session created after another had ended.

```quint session-lifetime/lifetime.qnt +=
  // SPEC-SESSION-012, SPEC-SESSION-017
  observation admittedAndRenewed = observed.lastEvent == Admitted

  // SPEC-SESSION-011
  observation expiredByClock = observed.lastEvent == Expired

  // SPEC-SESSION-016
  observation loggedOut = observed.lastEvent == LoggedOut

  // SPEC-SESSION-011, SPEC-SESSION-012: the session ended after the request read it, and the write changed nothing.
  observation refusedAfterRace = observed.lastEvent == RefusedAfterRace

  // SPEC-SESSION-017
  observation answeredUnavailable = observed.lastEvent == AnsweredUnavailable

  // SPEC-SESSION-011: a new session after an ended one, which never brings the ended one back.
  observation createdAfterEnd = observed.lastEvent == CreatedAfterEnd
}
```
