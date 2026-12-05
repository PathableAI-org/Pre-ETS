// The cache, as the components that use it see it: records that expire, and operations that are each one atomic step.
// Redis is an implementation detail; this model keeps only the properties other components rely on.
//
// A record holds a value and an absolute expiry. It is live while the clock is before that expiry; liveness is derived
// and never stored. The cache owns the clock: `now` moves only forward, through `tick`. Each operation reads `now`
// inside its own step and leaves its result in `answer`.
//
// Assumes: the store never evicts a key before its expiry (Redis `noeviction`, or an eviction policy that spares these
// keys); the cache's clock is the only time source.
// Guarantees: each operation is one atomic step that reads `now` inside it; expired means absent to every operation;
// reads see only live records; createIfAbsent is exclusive; touch never resurrects; every record expires within the
// largest TTL.
//
// cacheStore is parameterised by its keys, values, TTLs and the last clock value. The `cache` module at the end
// instantiates it to check this model on its own.
//
// Covers: read, createIfAbsent, touch and delete on live, absent and expired keys, and the clock.
// Leaves out: connection to server.qnt and session.qnt, clients and concurrent callers, unavailability and ambiguous
// outcomes, consume (read-and-delete), unconditional overwrite, compare-and-set, and when expired records are
// physically removed.
// Cites: no requirement yet. Every property is technical.
module cacheStore {
  // The keys the model draws from.
  const Keys: Set[str]
  // The values the model draws from.
  const Values: Set[str]
  // The TTLs a write may give; all positive, so no record is held forever.
  const Ttls: Set[int]
  // The last value of the clock.
  const MaxTime: int

  // A stored record: its value and the absolute time it expires.
  type Record = { value: str, expiresAt: int }

  // What an operation answers.
  type Answer =
    | Got(str)
    | Absent
    | Created
    | Exists
    | Touched
    | Deleted

  // An operation, for bookkeeping.
  type Op =
    | Start
    | Read(str)
    | CreateIfAbsent({ key: str, value: str, ttl: int })
    | Touch({ key: str, ttl: int })
    | Delete(str)
    | Tick
    | Finished

  // The stored records, one entry per key. A key that holds no record holds Empty; a record may be expired and still
  // stored. Fixing the domain to Keys keeps Apalache's check fast; Values never holds "", so Empty is never written.
  var records: str -> Record
  // The cache's clock.
  var now: int
  // The answer of the latest operation.
  var answer: Answer
  // Bookkeeping, read only by properties: the latest operation, and the records and clock just before it.
  var lastOp: { op: Op, recordsBefore: str -> Record, nowBefore: int }

  // The entry of a key that holds no record. Its expiry, 0, is never after `now`, so it is never live.
  val Empty: Record = { value: "", expiresAt: 0 }

  // Whether `k` holds a live record in `rs` at time `t`.
  pure def live(rs: str -> Record, t: int, k: str): bool =
    t < rs.get(k).expiresAt

  // Whether `a` and `b` hold the same entry for `k`: the same record, or Empty in both.
  pure def sameEntry(a: str -> Record, b: str -> Record, k: str): bool =
    a.get(k) == b.get(k)

  // Whether `op` acts on the key `k`.
  pure def actsOn(op: Op, k: str): bool =
    match op {
      | Read(j) => j == k
      | CreateIfAbsent(c) => c.key == k
      | Touch(t) => t.key == k
      | Delete(j) => j == k
      | _ => false
    }

  // The largest TTL a write can give.
  val MaxTtl = Ttls.fold(0, (a, t) => if (t > a) t else a)

  // Starts an empty cache at time 0. Tests call this through init.
  action init = all {
    records' = Keys.mapBy(_ => Empty),
    now' = 0,
    answer' = Absent,
    lastOp' = { op: Start, recordsBefore: Keys.mapBy(_ => Empty), nowBefore: 0 },
  }

  // `get` is a built-in name in Quint, so the get operation is `read`.
  // Answers the value of a live record, otherwise Absent. Nothing is written.
  action read(k: str): bool = all {
    records' = records,
    now' = now,
    answer' = if (live(records, now, k)) Got(records.get(k).value) else Absent,
    lastOp' = { op: Read(k), recordsBefore: records, nowBefore: now },
  }

  // Writes a record only when `k` has no live record; an expired stored record is overwritten.
  action createIfAbsent(k: str, v: str, ttl: int): bool = all {
    records' = if (live(records, now, k)) records else records.set(k, { value: v, expiresAt: now + ttl }),
    now' = now,
    answer' = if (live(records, now, k)) Exists else Created,
    lastOp' = { op: CreateIfAbsent({ key: k, value: v, ttl: ttl }), recordsBefore: records, nowBefore: now },
  }

  // Sets a live record's expiry to now + ttl, keeping its value; it may shorten. An absent or expired key is not written.
  action touch(k: str, ttl: int): bool = all {
    records' =
      if (live(records, now, k)) records.set(k, { value: records.get(k).value, expiresAt: now + ttl })
      else records,
    now' = now,
    answer' = if (live(records, now, k)) Touched else Absent,
    lastOp' = { op: Touch({ key: k, ttl: ttl }), recordsBefore: records, nowBefore: now },
  }

  // Removes the key's record. Deleted when it was live, Absent otherwise (an expired stored record goes too, which is
  // internal).
  action delete(k: str): bool = all {
    records' = records.set(k, Empty),
    now' = now,
    answer' = if (live(records, now, k)) Deleted else Absent,
    lastOp' = { op: Delete(k), recordsBefore: records, nowBefore: now },
  }

  // The clock moves forward by one, up to MaxTime.
  action tick = all {
    now < MaxTime,
    records' = records,
    now' = now + 1,
    answer' = answer,
    lastOp' = { op: Tick, recordsBefore: records, nowBefore: now },
  }

  // The clock has reached MaxTime; nothing changes.
  action finished = all {
    now == MaxTime,
    records' = records,
    now' = now,
    answer' = answer,
    lastOp' = { op: Finished, recordsBefore: records, nowBefore: now },
  }

  // Operations are allowed at any time, including MaxTime.
  action step = any {
    nondet k = Keys.oneOf()
    nondet v = Values.oneOf()
    nondet ttl = Ttls.oneOf()
    any {
      read(k),
      createIfAbsent(k, v, ttl),
      touch(k, ttl),
      delete(k),
    },
    tick,
    finished,
  }

  // technical: a read answers the value of a live record, and Absent when the key is absent or expired; it writes nothing.
  invariant readsSeeOnlyLive =
    match lastOp.op {
      | Read(k) =>
        and {
          answer == (if (live(lastOp.recordsBefore, lastOp.nowBefore, k)) Got(lastOp.recordsBefore.get(k).value) else Absent),
          records == lastOp.recordsBefore,
        }
      | _ => true
    }

  // technical: createIfAbsent answers Created exactly when the key had no live record, and writes only then.
  invariant createIsExclusive =
    match lastOp.op {
      | CreateIfAbsent(c) =>
        val wasLive = live(lastOp.recordsBefore, lastOp.nowBefore, c.key)
        and {
          (answer == Created) iff not(wasLive),
          answer == Created or answer == Exists,
          answer == Created implies
            records.get(c.key) == { value: c.value, expiresAt: lastOp.nowBefore + c.ttl },
          answer == Exists implies records == lastOp.recordsBefore,
        }
      | _ => true
    }

  // technical: touch answers Touched exactly when the key was live, keeps the value, and never resurrects an expired key.
  invariant touchNeverResurrects =
    match lastOp.op {
      | Touch(t) =>
        val wasLive = live(lastOp.recordsBefore, lastOp.nowBefore, t.key)
        and {
          (answer == Touched) iff wasLive,
          answer == Touched or answer == Absent,
          answer == Touched implies
            records.get(t.key) == {
              value: lastOp.recordsBefore.get(t.key).value,
              expiresAt: lastOp.nowBefore + t.ttl,
            },
          answer == Absent implies records == lastOp.recordsBefore,
        }
      | _ => true
    }

  // technical: after a delete the key is absent, and Deleted means it was live.
  invariant deleteRemoves =
    match lastOp.op {
      | Delete(k) =>
        and {
          not(live(records, now, k)),
          (answer == Deleted) iff live(lastOp.recordsBefore, lastOp.nowBefore, k),
          answer == Deleted or answer == Absent,
        }
      | _ => true
    }

  // technical: an operation on one key leaves every other key's entry unchanged; tick and finished change no record.
  invariant keyIsolation =
    match lastOp.op {
      | Tick => records == lastOp.recordsBefore
      | Finished => records == lastOp.recordsBefore
      | Start => true
      | _ => Keys.forall(j => actsOn(lastOp.op, j) or sameEntry(lastOp.recordsBefore, records, j))
    }

  // technical: every stored record expires within the largest TTL of now.
  invariant boundedLifetime = Keys.forall(k => records.get(k).expiresAt <= now + MaxTtl)

  // technical: a live record stays stored and unchanged unless the operation deleted or touched it, so it stays live
  // until its expiry: time passing never removes it early.
  invariant recordsLiveUntilExpiry =
    lastOp.op != Start implies Keys.forall(k =>
      (live(lastOp.recordsBefore, lastOp.nowBefore, k) and not(actsOn(lastOp.op, k) and isDeleteOrTouch(lastOp.op))) implies
        records.get(k) == lastOp.recordsBefore.get(k)
    )

  // Whether `op` is a Delete or a Touch.
  pure def isDeleteOrTouch(op: Op): bool =
    match op {
      | Delete(_) => true
      | Touch(_) => true
      | _ => false
    }

  // technical: a create on a live key is refused with Exists.
  observation createConflict =
    match lastOp.op {
      | CreateIfAbsent(_) => answer == Exists
      | _ => false
    }

  // technical: a create succeeds on a key whose stored record has expired.
  observation createAfterExpiry =
    match lastOp.op {
      | CreateIfAbsent(c) =>
        answer == Created and lastOp.recordsBefore.get(c.key) != Empty
      | _ => false
    }

  // technical: a touch makes a live record expire later.
  observation touchExtends =
    match lastOp.op {
      | Touch(t) => answer == Touched and records.get(t.key).expiresAt > lastOp.recordsBefore.get(t.key).expiresAt
      | _ => false
    }

  // technical: a touch makes a live record expire sooner.
  observation touchShortens =
    match lastOp.op {
      | Touch(t) => answer == Touched and records.get(t.key).expiresAt < lastOp.recordsBefore.get(t.key).expiresAt
      | _ => false
    }

  // technical: a read finds nothing on a key whose stored record has expired.
  observation readAfterExpiry =
    match lastOp.op {
      | Read(k) => answer == Absent and lastOp.recordsBefore.get(k) != Empty
      | _ => false
    }

  // technical: a delete removes a live record.
  observation deleteLive =
    match lastOp.op {
      | Delete(_) => answer == Deleted
      | _ => false
    }

  // A record that was created can be read.
  run createThenReadTest =
    init
      .then(createIfAbsent("k1", "v1", 1))
      .then(read("k1"))
      .expect(answer == Got("v1"))

  // A record is absent once its TTL has passed.
  run expiryTest =
    init
      .then(createIfAbsent("k1", "v1", 1))
      .then(tick)
      .then(read("k1"))
      .expect(answer == Absent)

  // A second create is refused and keeps the first value.
  run createTwiceTest =
    init
      .then(createIfAbsent("k1", "v1", 2))
      .then(createIfAbsent("k1", "v2", 2))
      .then(all { assert(answer == Exists), read("k1") })
      .expect(answer == Got("v1"))

  // A touch after expiry finds nothing, and a create then succeeds.
  run touchAfterExpiryTest =
    init
      .then(createIfAbsent("k1", "v1", 1))
      .then(tick)
      .then(touch("k1", 2))
      .then(all { assert(answer == Absent), createIfAbsent("k1", "v2", 1) })
      .expect(answer == Created)
}

// The cache checked on its own, over two keys, two values and two TTLs.
module cache {
  import cacheStore(Keys = Set("k1", "k2"), Values = Set("v1", "v2"), Ttls = Set(1, 2), MaxTime = 4).* from "./cache"
}
