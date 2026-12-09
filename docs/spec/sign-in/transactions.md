# Sign-in transactions: can callbacks racing for one sign-in transaction establish two sessions?

A browser may present one callback twice, by a replay, a double submission or a retry after an error, and the copies
can reach different containers at the same time, while the shared clock runs and the store that holds sign-in
transactions and sessions stops answering or loses an answer. A callback may also come from another browser or reach
another tenant, by mistake or by a stranger replaying it. This file models those actors and checks SPEC-SESSION-027,
030, 038 and 040, from the [claim map](README.md#claim-map), across every interleaving within its bounds. Which
answers confirm fresh authentication is in the outcome table of [callback.md](callback.md); this model takes that
result as one choice.

## What the model holds

The store holds the sign-in transaction's record: how many ticks of the shared clock remain in its lifetime, or no
record at all. A sign-in transaction is live while its record exists and its lifetime has not passed. As in
[session-lifetime](../session-lifetime/lifetime.md), time is kept as that remaining count, so the model has finitely
many states and its check covers any length of time.

The bounds are two containers, one sign-in transaction and lifetimes of 1 or 2 ticks. Two containers are the fewest
in which two copies of one callback are served at once. Every claim here is about one sign-in transaction: another
transaction's callback cannot consume this one. A lifetime of 1 lets the lifetime pass between a callback's read and
its consumption; a lifetime of 2 lets a callback consume a transaction whose lifetime has not yet passed after a tick.

A container serving a callback reads the sign-in transaction, then consumes it, then, if fresh authentication is
confirmed, writes the new session, then answers. A callback from another browser or another tenant is denied at the
read and never consumes the transaction, so a stranger cannot use up someone else's sign-in, and the browser that
started it can still complete it. Consuming is a conditional write: it removes the record only if the transaction is
still live at that moment, and the callback goes on only if it removed it, so of two callbacks that both read it live,
one consumes it and the other is denied. The read and the consumption are separate steps, so a container that went on
from its read alone, or consumed without the condition, would break a claim. A consumed transaction is gone whatever
the callback's outcome, so a callback that is then denied or unavailable cannot be completed by a copy of it. The store
may apply a write and still fail to answer it.

```quint sign-in/transactions.qnt +=
module transactions {
  pure val Containers: Set[int] = Set(1, 2)
  pure val Lifetimes: Set[int] = Set(1, 2)

  type Record = Absent | Held(int)
  type Phase = Free | Arrived | Found | Consumed | Done
  type Reply = NoReply | Established | Denied | Unavailable
  type Verdict = Confirmed | Unconfirmed | ProviderSilent
  type Work = { phase: Phase, reply: Reply, foreign: bool, lapsedBefore: bool }
  type Event = NoEvent | Started | EstablishedSession | DeniedForeign | DeniedAfterRace | DeniedLapsed
    | DeniedUnconfirmed | AppliedUnanswered | AnsweredUnavailable
  type Observed = { establishedLapsed: bool, foreignConsumed: bool, deniedWrote: bool, lastEvent: Event }

  pure val NoWork: Work = { phase: Free, reply: NoReply, foreign: false, lapsedBefore: false }
```

The state is the store's record of the sign-in transaction, whether the store answers, and each container's callback
in flight. `started`, `lapsed` and `sessions` are history the model observes and never steers by: whether the
transaction was started, whether its lifetime has passed, and how many sessions the store has written for it, counting
those written without an answer. `observed` holds a flag for each of SPEC-SESSION-030, 038 and 040, and the last step
worth witnessing.

```quint sign-in/transactions.qnt +=
  var transaction: Record
  var storeAnswers: bool
  var work: int -> Work
  var started: bool
  var lapsed: bool
  var sessions: int
  var observed: Observed

  def live: bool = match transaction {
    | Held(remaining) => remaining > 0
    | Absent => false
  }

  action init = all {
    transaction' = Absent,
    storeAnswers' = true,
    work' = Containers.mapBy(_ => NoWork),
    started' = false,
    lapsed' = false,
    sessions' = 0,
    observed' = { establishedLapsed: false, foreignConsumed: false, deniedWrote: false, lastEvent: NoEvent },
  }
```

## Starting

Starting a sign-in transaction writes its record with its whole lifetime ahead. It happens once: a later sign-in
starts another transaction, which these callbacks do not name.

```quint sign-in/transactions.qnt +=
action start: bool = all {
  not(started),
  storeAnswers,
  nondet l = Lifetimes.oneOf()
  transaction' = Held(l),
  started' = true,
  observed' = { ...observed, lastEvent: Started },
  storeAnswers' = storeAnswers, work' = work, lapsed' = lapsed, sessions' = sessions,
}
```

## Callbacks

A callback naming the transaction arrives at a free container, any number of times, from the browser and tenant the
transaction began under or, `foreign`, from another. The read gets no answer; denies a foreign callback without
touching the transaction; finds the transaction live; or finds it gone or lapsed and denies the callback.

```quint sign-in/transactions.qnt +=
  action arrive(c: int, foreign: bool): bool = all {
    started,
    work.get(c).phase == Free,
    work' = work.set(c, { ...NoWork, phase: Arrived, foreign: foreign }),
    observed' = { ...observed, lastEvent: NoEvent },
    transaction' = transaction, storeAnswers' = storeAnswers, started' = started, lapsed' = lapsed,
    sessions' = sessions,
  }

  action read(c: int): bool = all {
    val w = work.get(c)
    all {
      w.phase == Arrived,
      work' = work.set(c,
        if (not(storeAnswers)) { ...w, phase: Done, reply: Unavailable }
        else if (w.foreign) { ...w, phase: Done, reply: Denied }
        else if (live) { ...w, phase: Found }
        else { ...w, phase: Done, reply: Denied }),
      observed' = {
        ...observed,
        lastEvent:
          if (storeAnswers and w.foreign) DeniedForeign
          else if (storeAnswers and not(live) and lapsed) DeniedLapsed
          else NoEvent,
      },
    },
    transaction' = transaction, storeAnswers' = storeAnswers, started' = started, lapsed' = lapsed,
    sessions' = sessions,
  }
```

Consuming is one step in the store, and removes the record only if the transaction is still live then. A callback
that finds it no longer live, because another callback consumed it or its lifetime passed after the read, is denied
with no change. The store can apply the removal and lose its answer, `answerLost`, so the container hears nothing and
answers unavailable, and the transaction is consumed all the same. The callback records whether the lifetime had
passed before this step. A foreign callback that removes the record sets SPEC-SESSION-040's flag.

```quint sign-in/transactions.qnt +=
action consume(c: int, answerLost: bool): bool = all {
  val w = work.get(c)
  val stillLive = storeAnswers and live
  all {
    w.phase == Found,
    transaction' = if (stillLive) Absent else transaction,
    work' = work.set(c,
      if (not(storeAnswers) or (stillLive and answerLost)) { ...w, phase: Done, reply: Unavailable }
      else if (not(stillLive)) { ...w, phase: Done, reply: Denied }
      else { ...w, phase: Consumed, lapsedBefore: lapsed }),
    observed' = {
      ...observed,
      // SPEC-SESSION-040
      foreignConsumed: observed.foreignConsumed or (stillLive and w.foreign),
      lastEvent:
        if (storeAnswers and not(stillLive)) DeniedAfterRace
        else if (stillLive and answerLost) AppliedUnanswered
        else NoEvent,
    },
  },
  storeAnswers' = storeAnswers, started' = started, lapsed' = lapsed, sessions' = sessions,
}
```

What the identity provider's answer and ID token give is one choice here, `verdict`, standing for rows 0 and 2 of
[callback.md](callback.md): confirmed, unconfirmed, or no answer from the identity provider. An unconfirmed callback
is denied and writes nothing; one the identity provider did not answer is unavailable and writes nothing. A confirmed
one writes the new session; the store may not answer, and writes nothing, or may apply the write and lose its answer,
and the callback answers unavailable either way. A callback that writes a session from a transaction whose lifetime
had passed before it was consumed sets SPEC-SESSION-038's flag, and a denied callback that wrote one sets
SPEC-SESSION-030's.

```quint sign-in/transactions.qnt +=
  action establish(c: int, verdict: Verdict, answerLost: bool): bool = all {
    val w = work.get(c)
    val writes = verdict == Confirmed and storeAnswers
    val reply =
      if (verdict == Unconfirmed) Denied
      else if (verdict == ProviderSilent or not(storeAnswers) or answerLost) Unavailable
      else Established
    all {
      w.phase == Consumed,
      sessions' = if (writes) sessions + 1 else sessions,
      work' = work.set(c, { ...w, phase: Done, reply: reply }),
      observed' = {
        ...observed,
        // SPEC-SESSION-038
        establishedLapsed: observed.establishedLapsed or (writes and w.lapsedBefore),
        // SPEC-SESSION-030
        deniedWrote: observed.deniedWrote or (writes and reply == Denied),
        lastEvent:
          if (verdict == Unconfirmed) DeniedUnconfirmed
          else if (writes and answerLost) AppliedUnanswered
          else NoEvent,
      },
    },
    transaction' = transaction, storeAnswers' = storeAnswers, started' = started, lapsed' = lapsed,
  }

  action respond(c: int): bool = all {
    val w = work.get(c)
    all {
      w.phase == Done,
      work' = work.set(c, NoWork),
      observed' = {
        ...observed,
        lastEvent:
          if (w.reply == Established) EstablishedSession
          else if (w.reply == Unavailable) AnsweredUnavailable
          else NoEvent,
      },
    },
    transaction' = transaction, storeAnswers' = storeAnswers, started' = started, lapsed' = lapsed,
    sessions' = sessions,
  }
```

## The shared clock and the store

A tick of the shared clock brings the transaction's lifetime one tick closer to passing. The store may keep a lapsed
record for a while and drop it at any later step, so liveness never rests on the record being gone. The store can stop
answering and answer again at any step, and keeps its records across.

```quint sign-in/transactions.qnt +=
  action tick: bool = all {
    transaction' = match transaction {
      | Held(remaining) => Held(if (remaining > 0) remaining - 1 else 0)
      | Absent => Absent
    },
    lapsed' = (lapsed or transaction == Held(1)),
    observed' = { ...observed, lastEvent: NoEvent },
    storeAnswers' = storeAnswers, work' = work, started' = started, sessions' = sessions,
  }

  action drop: bool = all {
    transaction == Held(0),
    transaction' = Absent,
    observed' = { ...observed, lastEvent: NoEvent },
    storeAnswers' = storeAnswers, work' = work, started' = started, lapsed' = lapsed, sessions' = sessions,
  }

  action setStoreAnswers(b: bool): bool = all {
    storeAnswers != b,
    storeAnswers' = b,
    observed' = { ...observed, lastEvent: NoEvent },
    transaction' = transaction, work' = work, started' = started, lapsed' = lapsed, sessions' = sessions,
  }

  action step = {
    nondet c = Containers.oneOf()
    nondet b = Set(true, false).oneOf()
    nondet foreign = Set(true, false).oneOf()
    nondet verdict = Set(Confirmed, Unconfirmed, ProviderSilent).oneOf()
    nondet lost = Set(true, false).oneOf()
    any {
      start, arrive(c, foreign), read(c), consume(c, lost), establish(c, verdict, lost), respond(c), tick, drop,
      setStoreAnswers(b),
    }
  }
```

## Claims

SPEC-SESSION-027 is a state invariant: the store never holds more than one session written for the transaction,
counting writes whose answer was lost. Nothing that writes a session reads `sessions`, so the invariant fails if two
callbacks can both go on to write.

```quint sign-in/transactions.qnt +=
// SPEC-SESSION-027
invariant oneSessionPerTransaction = sessions <= 1
```

SPEC-SESSION-038: no session is written from a transaction whose lifetime had passed before it was consumed, including
when it passed between the read and the consumption. SPEC-SESSION-040: no callback from another browser or tenant
removes the transaction. SPEC-SESSION-030, in part: no callback answered denied has written a session; the rest of the
claim, its status and Login action, is in [callback.md](callback.md).

```quint sign-in/transactions.qnt +=
  // SPEC-SESSION-038
  invariant neverEstablishedLapsed = not(observed.establishedLapsed)

  // SPEC-SESSION-040
  invariant foreignNeverConsumes = not(observed.foreignConsumed)

  // SPEC-SESSION-030
  invariant deniedNeverWrites = not(observed.deniedWrote)
```

## Witnesses

Each observation is a state some trace must reach, so the invariants are not passing over states that never happen: a
session established; a callback from another browser or tenant denied; a callback that read the transaction live and
found it gone at its consumption; a callback denied because the lifetime had passed; a consumed transaction whose
fresh authentication was not confirmed; a write the store applied without answering; and a callback answered
unavailable.

```quint sign-in/transactions.qnt +=
  // SPEC-SESSION-027
  observation established = observed.lastEvent == EstablishedSession

  // SPEC-SESSION-040
  observation deniedForeign = observed.lastEvent == DeniedForeign

  // SPEC-SESSION-027, SPEC-SESSION-038: another callback consumed it, or its lifetime passed, after this one read it.
  observation deniedAfterRace = observed.lastEvent == DeniedAfterRace

  // SPEC-SESSION-038
  observation deniedLapsed = observed.lastEvent == DeniedLapsed

  // SPEC-SESSION-027, SPEC-SESSION-030: the transaction is consumed though no session follows.
  observation deniedUnconfirmed = observed.lastEvent == DeniedUnconfirmed

  // SPEC-SESSION-027: the store applied a removal or a session write and its answer was lost.
  observation appliedUnanswered = observed.lastEvent == AppliedUnanswered

  // SPEC-SESSION-027
  observation answeredUnavailable = observed.lastEvent == AnsweredUnavailable
}
```
