# Session lifetime: can a race between containers keep an ended session alive?

Requests for one session can reach any container of a deployment, and containers act at the same time as each other,
as the shared clock and as the session store, which can stop answering. This file models those actors and checks
SPEC-SESSION-011, 012 and 018, from the [claim map](README.md#claim-map), and SPEC-SESSION-056, from the
[sign-in claim map](../sign_in/README.md#claim-map), across every interleaving within its bounds. The other claims are
rules for the code, in [rules.md](rules.md), or responses, in [session_admission](../session_admission/responses.md);
this model follows them and checks none of them.

## What the model holds

The session store holds one record per session: how many ticks of the shared clock remain before its deadline, or no
record at all. A session is valid while its record exists and its deadline is still ahead. Time is kept as that
remaining count, not as clock times, because every claim here only asks whether a deadline is still ahead. The model
then has finitely many states and no last tick, so its check covers any length of time.

The bounds are two containers, one session and idle timeouts of 1 or 2 ticks. Two containers are the fewest in which
one container's request can read a session and, before it writes, another container's logout or the shared clock can
end that session. Every claim here is about one session; SPEC-SESSION-016, about other sessions, is a rule. An idle
timeout of 2 is the smallest in which a renewal moves a deadline that was still ahead. Two values let the tenant raise
its idle timeout after a session has ended, so a design in which that brought the session back would break
SPEC-SESSION-011. Which tenant a session belongs to is admission's question, in
[session_admission](../session_admission/README.md), so one tenant is enough here.

A container's request reads its session from the session store, then writes the renewal or the logout, then answers.
The write is conditional: it changes the record only if the session is still valid at that moment, so a request whose
session ended between its read and its write changes nothing. The read and the conditional write are separate steps,
so a container that admitted or logged out on its read alone, or wrote without the condition, would break a claim. The
session store may apply a write and still fail to answer it, so a container cannot tell an unanswered write from one
that never happened.

```quint session_lifetime/lifetime.qnt +=
module lifetime {
  // CI probe for #920: a comment-only edit that changes this model's pass key.
  pure val Containers: Set[int] = Set(1, 2)
  pure val Sessions: Set[int] = Set(1)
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
    endedBefore: bool,
    answeredByStore: bool,
    confirmedNotValid: bool,
  }
  type Event = NoEvent | Created | Admitted | Expired | LoggedOut | SignedOutAlreadyEnded | RefusedAfterRace
    | StoppedBeforeWrite | AppliedUnanswered | AnsweredUnavailable
  type Observed = {
    admittedEnded: bool,
    admittedUnanswered: bool,
    signedOutUnconfirmed: bool,
    lastEvent: Event,
  }

  pure val NoWork: Work = {
    phase: Free, kind: Renewing, session: 0, idleTimeout: 0, reply: NoReply, endedBefore: false,
    answeredByStore: false, confirmedNotValid: false,
  }
```

The state is the session store's records, whether the store can answer, the tenant's current idle timeout, and each
container's request in flight. `created` and `ended` are history the model observes and never steers by: which
sessions have been created, and which have ended, because the shared clock reached their deadline or a logout's write
removed them. `observed` holds a flag for each claim that some step broke, and the last step worth witnessing.

```quint session_lifetime/lifetime.qnt +=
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
    observed' = { admittedEnded: false, admittedUnanswered: false, signedOutUnconfirmed: false, lastEvent: NoEvent },
  }
```

## Creation

Sign-in is not modeled: creation is one step that writes a new session's record with its deadline one idle timeout
ahead. A new session never takes the place of an earlier one, so creation only ever uses a session that was never
created, and the model's one session is created once.

```quint session_lifetime/lifetime.qnt +=
action create(s: int): bool = all {
  not(created.contains(s)),
  storeAnswers,
  record' = record.set(s, Held(idleTimeout)),
  created' = created.union(Set(s)),
  observed' = { ...observed, lastEvent: Created },
  storeAnswers' = storeAnswers, idleTimeout' = idleTimeout, work' = work, ended' = ended,
}
```

## Requests

A request arrives at a free container for a session the browser holds, which may since have ended, and takes the idle
timeout of the tenant configuration tenant resolution gave it. A renewing request stands for every request admission
sees that is not designated non-renewing; a logging-out request is a logout.

```quint session_lifetime/lifetime.qnt +=
action arrive(c: int, k: Kind, s: int): bool = all {
  work.get(c).phase == Free,
  created.contains(s),
  work' = work.set(c, { ...NoWork, phase: Arrived, kind: k, session: s, idleTimeout: idleTimeout }),
  observed' = { ...observed, lastEvent: NoEvent },
  record' = record, storeAnswers' = storeAnswers, idleTimeout' = idleTimeout, created' = created, ended' = ended,
}
```

The read finds the session valid, finds it not valid and refuses the request, or gets no answer from the session store.
The request records whether its session had ended by then, and whether the store answered that it is not valid.

```quint session_lifetime/lifetime.qnt +=
action read(c: int): bool = all {
  val w = work.get(c)
  val e = ended.contains(w.session)
  all {
    w.phase == Arrived,
    work' = work.set(c,
      if (not(storeAnswers)) { ...w, phase: Written, reply: Unanswered, endedBefore: e }
      else if (valid(w.session)) { ...w, phase: ReadValid, endedBefore: e }
      else { ...w, phase: Written, reply: Refused, endedBefore: e, confirmedNotValid: true }),
  },
  observed' = { ...observed, lastEvent: NoEvent },
  record' = record, storeAnswers' = storeAnswers, idleTimeout' = idleTimeout, created' = created, ended' = ended,
}
```

The write is one step in the session store, and changes the record only if the session is still valid then. A renewal
moves the deadline one idle timeout ahead, the one the request took, which may be shorter than what remained. A logout
removes the record, and the session has ended. A session that ended after the read is refused here, with no change. The
store can apply the write and lose its answer, `answerLost`, so the container hears nothing, as when the store did not
apply it at all. The request records whether its session had ended before this write, whether the store applied
the write and answered, and whether the store answered that the session is no longer valid: a logout it ended, or a
session that ended after the read.

```quint session_lifetime/lifetime.qnt +=
action write(c: int, answerLost: bool): bool = all {
  val w = work.get(c)
  val s = w.session
  val stillValid = storeAnswers and valid(s)
  val answered = storeAnswers and not(answerLost)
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
        if (not(answered)) Unanswered
        else if (not(stillValid)) Refused
        else if (w.kind == Renewing) Renewed
        else Ended,
      endedBefore: ended.contains(s),
      answeredByStore: stillValid and answered,
      confirmedNotValid: answered and (not(stillValid) or w.kind == LoggingOut),
    }),
    observed' = {
      ...observed,
      lastEvent:
        if (not(storeAnswers)) StoppedBeforeWrite
        else if (not(stillValid)) RefusedAfterRace
        else if (answerLost) AppliedUnanswered
        else NoEvent,
    },
  },
  storeAnswers' = storeAnswers, idleTimeout' = idleTimeout, created' = created,
}
```

The container answers from the reply. A renewing request whose renewal was written is admitted; a logout gets the
signed-out page when its write removed the record or its session was already not valid, as the
[sign-in rules](../sign_in/rules.md#logout) say; a request the session store did not answer is session unavailable,
admitted to nothing, and gets HTTP 500. Each claim's flag records a step that broke it, whichever step gave the
reply.

```quint session_lifetime/lifetime.qnt +=
action respond(c: int): bool = all {
  val w = work.get(c)
  val admitted = w.kind == Renewing and w.reply == Renewed
  val signedOut = w.kind == LoggingOut and (w.reply == Ended or w.reply == Refused)
  all {
    w.phase == Written,
    work' = work.set(c, NoWork),
    observed' = {
      // SPEC-SESSION-012
      admittedEnded: observed.admittedEnded or (admitted and w.endedBefore),
      // SPEC-SESSION-018
      admittedUnanswered: observed.admittedUnanswered or (admitted and not(w.answeredByStore)),
      // SPEC-SESSION-056
      signedOutUnconfirmed: observed.signedOutUnconfirmed
        or (signedOut and (not(w.confirmedNotValid) or valid(w.session))),
      lastEvent:
        if (admitted) Admitted
        else if (signedOut and w.reply == Ended) LoggedOut
        else if (signedOut) SignedOutAlreadyEnded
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

```quint session_lifetime/lifetime.qnt +=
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
the tenant's idle timeout at any step; it reaches a session only through the next renewal that takes it, and never an
ended one.

```quint session_lifetime/lifetime.qnt +=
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
    nondet lost = Set(true, false).oneOf()
    any {
      create(s), arrive(c, k, s), read(c), write(c, lost), respond(c), tick, drop(s), setStoreAnswers(b),
      changeIdleTimeout(t),
    }
  }
```

## Claims

SPEC-SESSION-011 is a state invariant: no session that has ended, by the clock or by a logout, has a record with its
deadline ahead. Nothing that renews, creates or changes the idle timeout reads `ended`, so the invariant fails if any of
them can make an ended session's deadline lie ahead again.

```quint session_lifetime/lifetime.qnt +=
// SPEC-SESSION-011
invariant endedNeverValidAgain = ended.forall(s => not(valid(s)))
```

SPEC-SESSION-012, 018 and 056 are flags the container's answer sets. SPEC-SESSION-012 and 018 are about renewing
requests, and 056 about logouts. A request is admitted under a session that had ended before the step that admitted it;
a logout gets the signed-out page without the session store having answered that its session is no longer valid, or
while its session is still valid; a request is admitted without the session store having answered the write that renewed
its session.

```quint session_lifetime/lifetime.qnt +=
  // SPEC-SESSION-012
  invariant admittedOnlyWhileValid = not(observed.admittedEnded)

  // SPEC-SESSION-056
  invariant signedOutNeedsStore = not(observed.signedOutUnconfirmed)

  // SPEC-SESSION-018
  invariant admissionNeedsStore = not(observed.admittedUnanswered)
```

## Witnesses

Each observation is a state some trace must reach, so the invariants are not passing over states that never happen: a
request admitted and its session renewed; a session expired by the clock; a logout that ended its session; a logout of
a session that had already ended; a request whose
session ended between its read and its write, refused at the write; a request whose read the store answered and whose
write it did not; a write the store applied without answering; and a request answered session unavailable.

```quint session_lifetime/lifetime.qnt +=
  // SPEC-SESSION-012, SPEC-SESSION-018
  observation admittedAndRenewed = observed.lastEvent == Admitted

  // SPEC-SESSION-011
  observation expiredByClock = observed.lastEvent == Expired

  // SPEC-SESSION-056
  observation loggedOut = observed.lastEvent == LoggedOut

  // SPEC-SESSION-056
  observation signedOutAlreadyEnded = observed.lastEvent == SignedOutAlreadyEnded

  // SPEC-SESSION-011, SPEC-SESSION-012: the session ended after the request read it, and the write changed nothing.
  observation refusedAfterRace = observed.lastEvent == RefusedAfterRace

  // SPEC-SESSION-056, SPEC-SESSION-018: the store answered the read, then stopped answering before the write.
  observation stoppedBeforeWrite = observed.lastEvent == StoppedBeforeWrite

  // SPEC-SESSION-056, SPEC-SESSION-018: the store applied the write and its answer was lost.
  observation appliedUnanswered = observed.lastEvent == AppliedUnanswered

  // SPEC-SESSION-018
  observation answeredUnavailable = observed.lastEvent == AnsweredUnavailable
}
```
