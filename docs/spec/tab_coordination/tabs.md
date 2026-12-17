# Tab coordination: can tabs acting at once show a session wrongly?

The tabs of one session learn of its renewals, logouts and end from the server and from each other, and each message or
answer can arrive late, out of order, or while a tab is suspended. This file models those actors and checks
SPEC-SESSION-044 to 046, 048 to 050, 055 and 059, from the [claim map](README.md#claim-map), across every interleaving
within its bounds. The other claims are rules for the code, in [rules.md](rules.md).

## What the model holds

The bounds are two tabs, one shared session and one later session, an idle timeout of 2 ticks with a warning lead of 1,
at most one renewal, and a clock that stops at tick 4. Two tabs are the fewest in which what one tab does must reach
another. One of them, the active tab, renews and logs out; the other, the passive tab, only confirms and receives, and
is the one that can be suspended. So every claim has a tab that learns of a change it did not make, including while
suspended, and the model stays small enough to check every interleaving. An idle timeout of 2 is the smallest that has
a warning period strictly between the start of a snapshot and its deadline. One renewal is enough for a tab to hold an
older snapshot than the server's, and to receive an answer older than one it has adopted; it comes after the first
tick, since a renewal in the tick the session began would not move its deadline. A clock that stops at 4 leaves the
tick at which the renewed session expires at the earliest, 3, and one more, so a tab that never ends its view at
expiry, of the first snapshot or the renewed one, breaks the bound below.
The later session comes from a new sign-in in the same browser, and its snapshot carries a higher revision than any
the shared session reaches, so only its coordination tag tells it apart. It can replace the shared session while that
is still valid only once the session has been renewed, the one case in which a tab can hold an older deadline than
the server's when it learns of the new session.

```quint tab_coordination/tabs.qnt +=
module tabs {
  pure val Tabs: Set[int] = Set(1, 2)
  pure val Active: int = 1
  pure val Passive: int = 2
  pure val Own: int = 1
  pure val Other: int = 2
  pure val IdleTimeout: int = 2
  pure val WarningLead: int = 1
  pure val MaxRevision: int = 2
  pure val LastTick: int = 4
```

SPEC-SESSION-048 is a bound on ticks of the shared clock. A tick moves the clock only once every running tab has handled
each message and answer it has, and has sent the one confirmation it owes in that tick: the model's assumption that a
running tab acts on what it learns well within one tick. A session that expires ends at a tick, which counts as the
first tick after its end whether or not the server was reachable before it; every tab reaches its held deadline then and
confirms before the next. A tab watching another tab's logout, or holding an answer to a confirmation it started before
it hid its content, confirms again only in the next tick, so a logout that ends the session just after that tab's last
confirmation is seen one tick later: the bound is 1 tick of reachable server.

```quint tab_coordination/tabs.qnt +=
pure val EndBound: int = 1
```

The server holds the session as valid or ended, with the cause it ended by, and its snapshot: its coordination tag, its
revision and its deadline. The browser presents one session to the server, the shared one until a new sign-in replaces
it. A snapshot in an answer carries the server time, and whether the latest logout attempt can still end the session.

```quint tab_coordination/tabs.qnt +=
type Snapshot = { tag: int, revision: int, deadline: int }
type Status = { snapshot: Snapshot, time: int, logoutSettled: bool }
type Answer = NoAnswer | Usable(Status) | Unauthenticated(int) | AnotherSession | Unanswered
type Cause = NotEnded | Expired | LoggedOut | Replaced
```

A tab holds a snapshot; whether it is running; whether it has hidden its content, opened the expiration warning, or
ended its view; the confirmation it has had answered and not yet handled; the answer to its last activity report or
logout; whether a logout it started still awaits its own confirmation; and the messages other tabs have sent it.
`afterHide` records whether the confirmation started while the tab's content was hidden, and the tab clears it whenever
it hides its content again. `sentWhileHidden` records the same from outside the tab: it is set when the confirmation is
sent and cleared by `update` on every step that hides the tab's content, and only the SPEC-SESSION-046 check reads it,
so that check does not rest on the tab's own bookkeeping. `ticksSinceEnd` counts the ticks of reachable server a running
tab has spent with its view open after its session ended; the tab never reads it.

```quint tab_coordination/tabs.qnt +=
  type ReadState = Idle | Answered
  type Purpose = Confirm | WarnCheck
  type Read = {
    state: ReadState, purpose: Purpose, afterHide: bool, afterLogout: bool, answer: Answer, sentWhileHidden: bool,
    sentWhileUnresolved: bool,
  }
  type Report = NoReport | RenewResult(Answer) | LogoutSent | LogoutDone | LogoutUnknown
  type Ending = Live | ExpiredState | SignedOutNotice
  type Message = Renewed(Snapshot) | EndedMessage(bool)
  type EndRecord = NoEndRecord | EndedByExpiry | EndedOtherwise

  type Tab = {
    awake: bool, ending: Ending, hidden: bool, warning: bool, held: Snapshot,
    warnChecked: bool, check: bool, readThisTick: bool, read: Read, report: Report,
    attempt: bool, inbox: Set[Message], ticksSinceEnd: int,
  }

  pure val NoRead: Read = {
    state: Idle, purpose: Confirm, afterHide: false, afterLogout: false, answer: NoAnswer, sentWhileHidden: false,
    sentWhileUnresolved: false,
  }
```

Tabs share two stored records as well as messages: that a logout is in progress, written before its request is sent, and
the end of the session once a tab has confirmed it, with whether it ended by expiry. A tab reads both at once, where a
message can wait behind an answer. `broken` holds a flag for each claim a step broke, `everRevealed` whether some tab
has shown again content it hid, and `history` whether a logout is unresolved as the glossary defines it, whether a
confirmation has resolved one, whether the session expired while none was, and whether a logout was sent or a new
sign-in happened after it expired; the tabs never read any of them.

```quint tab_coordination/tabs.qnt +=
  type Broken = { revision: bool, reveal: bool, expired: bool, notice: bool, final: bool, warning: bool }
  type History = { unresolved: bool, resolved: bool, clean: bool, byLogout: bool, bySignIn: bool }

  var clock: int
  var cause: Cause
  var server: Snapshot
  var reachable: bool
  var browserSession: Snapshot
  var logoutPending: bool
  var endRecord: EndRecord
  var logoutFrom: int
  var logoutSettled: bool
  var tabs: int -> Tab
  var broken: Broken
  var everRevealed: bool
  var history: History

  def valid: bool = cause == NotEnded
```

## How a tab judges

A tab has observed a logout of its session when a logout of it is in progress, whichever tab sent it, or when the end
record says the session ended otherwise than by expiry. A tab whose session has ended shows
the expired state only when it observed no logout and the session ended by expiry. An unauthenticated answer means
the browser still presents the shared session and it has ended, by a logout, which the tab has then observed, or by
expiry; so the tab judges expiry from the end record, or from the deadline of the snapshot it holds being at or before
the server time of the answer. An answer from another session means a new sign-in replaced the shared session, which
may have ended it while it was still valid, before the deadline the tab holds or a later one it never adopted; so the
tab judges expiry only from the end record, and otherwise shows the signed-out notice.

```quint tab_coordination/tabs.qnt +=
  def observedLogout(w: Tab): bool = logoutPending or endRecord == EndedOtherwise

  def watching(w: Tab): bool = logoutPending and not(w.attempt)

  def endingFor(w: Tab, time: int): Ending =
    if (observedLogout(w)) SignedOutNotice
    else if (endRecord == EndedByExpiry or w.held.deadline <= time) ExpiredState
    else SignedOutNotice

  def endingForOther(w: Tab): Ending =
    if (observedLogout(w)) SignedOutNotice
    else if (endRecord == EndedByExpiry) ExpiredState
    else SignedOutNotice
```

A message goes to every other tab whose view is still live, and waits in its inbox until that tab handles it. A tab
adopts a snapshot only of its own session and only with a higher revision, and adopting one closes the warning, whose
threshold has moved.

```quint tab_coordination/tabs.qnt +=
  def send(ts: int -> Tab, from: int, m: Message): int -> Tab =
    ts.keys().mapBy(u =>
      if (u == from or ts.get(u).ending != Live) ts.get(u)
      else { ...ts.get(u), inbox: ts.get(u).inbox.union(Set(m)) })

  def adopt(w: Tab, s: Snapshot): Tab =
    if (s.tag == w.held.tag and s.revision > w.held.revision)
      { ...w, held: s, warning: false, warnChecked: false }
    else w
```

A tab owes a confirmation while its content is hidden, while another tab's logout is in progress, once it resumes, and
when the clock reaches the warning period of the snapshot it holds. It sends at most one confirmation in each tick, so a
tab that does not act on an answer cannot hold the clock back by asking again. A running tab with a live view owes a
step while it has a message, an answer or a confirmation to handle, or has reached its held deadline with its content
still shown.

```quint tab_coordination/tabs.qnt +=
  def warnDue(w: Tab): bool =
    WarningLead > 0 and not(w.warning) and not(w.warnChecked)
      and clock >= w.held.deadline - WarningLead and clock < w.held.deadline

  def wantsRead(w: Tab): bool = not(w.readThisTick) and (w.hidden or watching(w) or w.check or warnDue(w))

  def hasResult(w: Tab): bool = match w.report {
    | RenewResult(_) => true
    | LogoutDone => true
    | LogoutUnknown => true
    | _ => false
  }

  def due(w: Tab): bool = w.awake and w.ending == Live and (
    w.inbox != Set() or w.read.state != Idle or hasResult(w)
      or (clock >= w.held.deadline and not(w.hidden)) or wantsRead(w)
  )
```

## What a step must not do

Every step that changes a tab goes through `update`, which compares each tab before and after it and raises the flag
of each claim the change broke. Each flag reads only what the tab shows and holds, and the server's state or the
answer the tab handled, never how the tab decided.

```quint tab_coordination/tabs.qnt +=
  def usableOwn(r: Read): bool = r.state == Answered and match r.answer {
    | Usable(st) => st.snapshot.tag == Own
    | _ => false
  }

  def check(b: Broken, ts: int -> Tab): Broken = {
    // SPEC-SESSION-044
    revision: b.revision or Tabs.exists(t =>
      ts.get(t).held.revision < tabs.get(t).held.revision or ts.get(t).held.tag != Own),
    // SPEC-SESSION-046
    reveal: b.reveal or Tabs.exists(t => {
      val w = tabs.get(t)
      val n = ts.get(t)
      w.hidden and not(n.hidden) and n.ending == Live
        and not(usableOwn(w.read) and w.read.sentWhileHidden and n.read.state == Idle)
    }),
    // SPEC-SESSION-059
    expired: b.expired or Tabs.exists(t =>
      tabs.get(t).ending != ExpiredState and ts.get(t).ending == ExpiredState
        and not(cause == Expired and history.clean)),
    // SPEC-SESSION-055
    notice: b.notice or Tabs.exists(t =>
      tabs.get(t).ending != SignedOutNotice and ts.get(t).ending == SignedOutNotice
        and cause == Expired and history.clean and not(history.byLogout or history.bySignIn)),
    // SPEC-SESSION-049
    final: b.final or Tabs.exists(t => {
      val w = tabs.get(t)
      val n = ts.get(t)
      w.ending != Live and (n.ending != w.ending or not(n.hidden) or n.warning)
    }),
    // SPEC-SESSION-050
    warning: b.warning or Tabs.exists(t => {
      val w = tabs.get(t)
      val n = ts.get(t)
      not(w.warning) and n.warning and not(
        w.read.state == Answered and n.read.state == Idle and match w.read.answer {
          | Usable(st) => st.snapshot.tag == Own and st.snapshot.revision == w.held.revision
              and st.time >= w.held.deadline - WarningLead and st.time < w.held.deadline
          | _ => false
        })
    }),
  }

  def marked(ts: int -> Tab): int -> Tab = ts.keys().mapBy(t =>
    if (not(tabs.get(t).hidden) and ts.get(t).hidden)
      { ...ts.get(t), read: { ...ts.get(t).read, sentWhileHidden: false } }
    else ts.get(t))

  action update(ts: int -> Tab): bool = all {
    tabs' = marked(ts),
    broken' = check(broken, marked(ts)),
    everRevealed' = (everRevealed or Tabs.exists(t =>
      tabs.get(t).hidden and not(ts.get(t).hidden) and ts.get(t).ending == Live)),
  }

  action sharedUnchanged: bool = all {
    clock' = clock, cause' = cause, server' = server, reachable' = reachable, browserSession' = browserSession,
    logoutPending' = logoutPending, endRecord' = endRecord, logoutFrom' = logoutFrom, logoutSettled' = logoutSettled,
    history' = history,
  }
```

Both tabs start running with the session's first snapshot and its content shown.

```quint tab_coordination/tabs.qnt +=
action init = all {
  val s = { tag: Own, revision: 1, deadline: IdleTimeout }
  val w = {
    awake: true, ending: Live, hidden: false, warning: false, held: s, warnChecked: false, check: false,
    readThisTick: false, read: NoRead, report: NoReport, attempt: false, inbox: Set(),
    ticksSinceEnd: 0,
  }
  all {
    clock' = 0, cause' = NotEnded, server' = s, reachable' = true, browserSession' = s,
    logoutPending' = false, endRecord' = NoEndRecord, logoutFrom' = 0, logoutSettled' = true,
    history' = { unresolved: false, resolved: false, clean: false, byLogout: false, bySignIn: false },
    tabs' = Tabs.mapBy(_ => w), everRevealed' = false,
    broken' = { revision: false, reveal: false, expired: false, notice: false, final: false, warning: false },
  }
}
```

## Hiding and confirming

At its held deadline a tab hides its content and confirms. Hiding marks a confirmation already under way as started
before the content was hidden, so its answer cannot show the content again.

```quint tab_coordination/tabs.qnt +=
action hideAtDeadline(t: int): bool = all {
  val w = tabs.get(t)
  all {
    w.awake, w.ending == Live, not(w.hidden), clock >= w.held.deadline,
    update(tabs.set(t, { ...w, hidden: true, read: { ...w.read, afterHide: false } })),
  }
}
```

The server answers a confirmation from the session the browser presents at that moment: a snapshot of it while it is
valid or once it is another session, unauthenticated once the shared session has ended, and nothing when the server is
unreachable. The tab handles the answer in a later step, so messages and other steps can come between.

```quint tab_coordination/tabs.qnt +=
action sendRead(t: int): bool = all {
  val w = tabs.get(t)
  all {
    w.awake, w.ending == Live, w.read.state == Idle, wantsRead(w),
    update(tabs.set(t, {
      ...w,
      check: false,
      readThisTick: true,
      read: {
        state: Answered,
        purpose: if (w.hidden or watching(w) or w.check) Confirm else WarnCheck,
        afterHide: w.hidden,
        afterLogout: logoutPending,
        sentWhileHidden: w.hidden,
        sentWhileUnresolved: history.unresolved,
        answer:
          if (not(reachable)) Unanswered
          else if (browserSession.tag != Own or valid)
            Usable({ snapshot: browserSession, time: clock, logoutSettled: logoutSettled })
          else Unauthenticated(clock),
      },
    })),
  }
}
```

A tab whose view has ended drops every answer. Otherwise:

- An unanswered confirmation hides the content and is tried again in the next tick; an unanswered check of the warning
  leaves the content as it is.
- Unauthenticated, or a snapshot of another session, ends the view as [How a tab judges](#how-a-tab-judges) says,
  records the end for the other tabs and tells them.
- A usable answer adopts its snapshot if newer, and tells the other tabs. It shows the content again only when the
  confirmation started after the content was hidden and no logout this tab started still awaits its own confirmation. It
  opens the warning only when it describes the snapshot the tab holds and its server time is in that snapshot's warning
  period.
- A logout the tab started is resolved as failed only by a confirmation started after it, at a time the attempt can no
  longer end the session; until then the content stays hidden and the tab confirms again in the next tick.
- Any tab's usable answer to a confirmation started after a logout was sent, at a time the attempt can no longer end the
  session, ends the record that the logout is in progress, as an unresolved logout ends in the glossary, but only while
  the clock is before the deadline of the snapshot it carries, by at least the bounded error of the tab's estimate of
  the shared clock, which the model takes as none: an answer that reaches the tab once the session may have expired
  comes too late to say no logout was unresolved when it did.

```quint tab_coordination/tabs.qnt +=
  def resolvesLogout(r: Read): bool = r.state == Answered and r.sentWhileUnresolved and match r.answer {
    | Usable(st) => st.snapshot.tag == Own and st.logoutSettled
    | _ => false
  }

  action endView(t: int, w: Tab, kind: Ending): bool = all {
    update(send(tabs.set(t, { ...w, ending: kind, warning: false, hidden: true, report: NoReport, inbox: Set() }),
      t, EndedMessage(kind == ExpiredState))),
    endRecord' = if (endRecord != NoEndRecord) endRecord
      else if (kind == ExpiredState) EndedByExpiry else EndedOtherwise,
  }

  action receiveRead(t: int): bool = all {
    val w0 = tabs.get(t)
    val w = { ...w0, read: NoRead }
    all {
      w0.awake, w0.read.state == Answered,
      if (w0.ending != Live) all { update(tabs.set(t, w)), endRecord' = endRecord, logoutPending' = logoutPending }
      else match w0.read.answer {
        | Unanswered => all {
            update(tabs.set(t, { ...w, hidden: w.hidden or w0.read.purpose == Confirm })),
            endRecord' = endRecord, logoutPending' = logoutPending,
          }
        | Unauthenticated(time) => all { endView(t, w, endingFor(w, time)), logoutPending' = logoutPending }
        | Usable(st) =>
            if (st.snapshot.tag != w.held.tag)
              all { endView(t, w, endingForOther(w)), logoutPending' = logoutPending }
            else {
              val newer = st.snapshot.revision > w.held.revision
              val failedLogout = w.attempt and st.logoutSettled and w0.read.afterHide
              val resolves = st.logoutSettled and w0.read.afterLogout
              val beforeDeadline = clock < st.snapshot.deadline
              val stillOut = w.attempt and not(failedLogout)
              val w1 = adopt(w, st.snapshot)
              val opens = WarningLead > 0 and st.snapshot.revision == w.held.revision
                and st.time >= st.snapshot.deadline - WarningLead and st.time < st.snapshot.deadline
              val w2 = {
                ...w1,
                attempt: w.attempt and not(failedLogout),
                hidden: w.hidden and not(w0.read.afterHide and not(stillOut)),
                warning: w1.warning or opens,
                warnChecked: w1.warnChecked or opens,
              }
              all {
                update(if (newer) send(tabs.set(t, w2), t, Renewed(st.snapshot)) else tabs.set(t, w2)),
                logoutPending' = if ((failedLogout or resolves) and beforeDeadline) false else logoutPending,
                endRecord' = endRecord,
              }
            }
        | _ => all { update(tabs.set(t, w)), endRecord' = endRecord, logoutPending' = logoutPending }
      },
    },
    clock' = clock, cause' = cause, server' = server, reachable' = reachable, browserSession' = browserSession,
    logoutFrom' = logoutFrom, logoutSettled' = logoutSettled,
    history' = if (resolvesLogout(tabs.get(t).read) and history.unresolved)
      { ...history, unresolved: false, resolved: true }
    else history,
  }
```

## Messages

A message to a tab whose view has ended changes nothing. A renewal is adopted as an answer's snapshot is; a renewal of
another session makes the tab confirm, since the browser may no longer hold its session. An ended
message ends the view, as expired only when its sender judged expiry and this tab observed no logout. No message shows
content again or opens the warning.

```quint tab_coordination/tabs.qnt +=
action deliver(t: int, m: Message): bool = all {
  val w0 = tabs.get(t)
  val w = { ...w0, inbox: w0.inbox.exclude(Set(m)) }
  all {
    w0.awake, w0.inbox.contains(m),
    update(tabs.set(t,
      if (w0.ending != Live) w
      else match m {
        | Renewed(s) => if (s.tag != w.held.tag) { ...w, check: true } else adopt(w, s)
        | EndedMessage(expired) => {
            ...w, ending: if (observedLogout(w)) SignedOutNotice else if (expired) ExpiredState else SignedOutNotice,
            warning: false, hidden: true, report: NoReport, inbox: Set(),
          }
      })),
  },
}
```

## Renewal and logout

The active tab reports activity, or Continue, while its content is shown. The server renews a valid session it can
reach and answers with the new snapshot, which may be lost after the server applied it, so no tab learns of the
renewal until it confirms. A report under a session that has ended, or under another session, is refused and renews
nothing; one under another session is refused for that reason (SPEC-SESSION-051), which tells the tab nothing of how
its own session ended.

```quint tab_coordination/tabs.qnt +=
  action renew(t: int, lost: bool): bool = all {
    val w = tabs.get(t)
    val applies = reachable and browserSession.tag == w.held.tag and valid
    all {
      t == Active, clock > 0, w.awake, w.ending == Live, not(w.hidden), w.report == NoReport, not(w.attempt),
      not(applies and server.revision >= MaxRevision),
      val s = { tag: Own, revision: server.revision + 1, deadline: clock + IdleTimeout }
      all {
        server' = if (applies) s else server,
        browserSession' = if (applies) s else browserSession,
        update(tabs.set(t, { ...w, report: RenewResult(
          if (not(reachable) or lost) Unanswered
          else if (applies) Usable({ snapshot: s, time: clock, logoutSettled: logoutSettled })
          else if (browserSession.tag != w.held.tag) AnotherSession
          else Unauthenticated(clock)) })),
      },
    },
    clock' = clock, cause' = cause, reachable' = reachable, logoutPending' = logoutPending,
    endRecord' = endRecord, logoutFrom' = logoutFrom, logoutSettled' = logoutSettled,
    history' = history,
  }

  action receiveReport(t: int): bool = all {
    val w0 = tabs.get(t)
    val w = { ...w0, report: NoReport }
    all {
      w0.awake, hasResult(w0),
      if (w0.ending != Live) all { update(tabs.set(t, w)), endRecord' = endRecord, logoutPending' = logoutPending }
      else match w0.report {
        | RenewResult(a) => match a {
            | Usable(st) =>
                if (st.snapshot.revision > w.held.revision and st.snapshot.tag == w.held.tag)
                  all { update(send(tabs.set(t, adopt(w, st.snapshot)), t, Renewed(st.snapshot))),
                        endRecord' = endRecord, logoutPending' = logoutPending }
                else all { update(tabs.set(t, w)), endRecord' = endRecord, logoutPending' = logoutPending }
            | Unauthenticated(time) => all { endView(t, w, endingFor(w, time)), logoutPending' = logoutPending }
            | AnotherSession => all { endView(t, w, endingForOther(w)), logoutPending' = logoutPending }
            | _ => all { update(tabs.set(t, w)), endRecord' = endRecord, logoutPending' = logoutPending }
          }
        | LogoutDone => all { endView(t, w, SignedOutNotice), logoutPending' = false }
        | _ => all { update(tabs.set(t, w)), endRecord' = endRecord, logoutPending' = logoutPending }
      },
    },
    clock' = clock, cause' = cause, server' = server, reachable' = reachable, browserSession' = browserSession,
    logoutFrom' = logoutFrom, logoutSettled' = logoutSettled,
    history' = if (tabs.get(t).report == LogoutDone) { ...history, unresolved: false } else history,
  }
```

A logout records that it is in progress before its request leaves, and hides the active tab's content. The server ends a
valid session it can reach, and its answer may be lost after it did. The clock waits for the server to take the logout,
and every later answer says it is settled. `late` stands for the logout reaching the session store at or after its
logout cutoff, wherever in the tick that falls: it then ends nothing, as SPEC-SESSION-057 in the [sign-in
rules](../sign_in/rules.md#logout) says, and in the model its answer is lost, so its tab, still hidden, confirms. A late
logout whose answer reaches its tab ends the record that a logout is in progress, since its answer has reached a tab,
and the tab shows the logout-incomplete notice; the model holds neither. A logout answered before its cutoff ends the
view with the signed-out notice; one whose outcome is unknown leaves the tab hidden and confirming, and the other tabs
confirm while it is in progress.

A confirmation already under way when a logout is sent started before it, so its answer cannot resolve the logout.

```quint tab_coordination/tabs.qnt +=
  def beforeLogout(ts: int -> Tab): int -> Tab = ts.keys().mapBy(u =>
    { ...ts.get(u), read: { ...ts.get(u).read, afterLogout: false, sentWhileUnresolved: false } })

  action logout(t: int): bool = all {
    val w = tabs.get(t)
    all {
      t == Active, w.awake, w.ending == Live, w.report == NoReport, not(logoutPending), logoutFrom == 0,
      update(beforeLogout(tabs.set(t, { ...w, attempt: true, hidden: true, warning: false,
        read: { ...w.read, afterHide: false }, report: LogoutSent }))),
      logoutPending' = true, logoutFrom' = t, logoutSettled' = false,
      history' = { ...history, unresolved: true, byLogout: history.byLogout or cause == Expired },
    },
    clock' = clock, cause' = cause, server' = server, reachable' = reachable, browserSession' = browserSession,
    endRecord' = endRecord,
  }

  action serveLogout(lost: bool, late: bool): bool = all {
    logoutFrom != 0,
    val applies = reachable and not(late) and browserSession.tag == Own and valid
    val w = tabs.get(logoutFrom)
    all {
      cause' = if (applies) LoggedOut else cause,
      update(tabs.set(logoutFrom, { ...w, report: if (not(reachable) or lost or late) LogoutUnknown else LogoutDone })),
    },
    logoutFrom' = 0, logoutSettled' = true,
    history' = history,
    clock' = clock, server' = server, reachable' = reachable, browserSession' = browserSession,
    logoutPending' = logoutPending, endRecord' = endRecord,
  }
```

## Suspension, a new sign-in and the clock

The passive tab can be suspended and resumed at any step. While suspended it handles nothing, and its messages and
answers wait. On resume it owes a confirmation; whether it hides its content first is best effort and not checked.

```quint tab_coordination/tabs.qnt +=
  action suspend(t: int): bool = all {
    t == Passive, tabs.get(t).awake,
    update(tabs.set(t, { ...tabs.get(t), awake: false })),
  }

  action resume(t: int): bool = all {
    not(tabs.get(t).awake),
    update(tabs.set(t, { ...tabs.get(t), awake: true, check: true })),
  }
```

A new sign-in in the same browser replaces the shared session with another session, whose tab announces its snapshot
to every tab. A sign-in whose callback ends the shared session while it is still valid (SPEC-SESSION-034) happens
only when two sign-ins race; the model lets it happen once the session has been renewed, when a tab can hold an older
deadline than the server's, which is when it could mislead a tab's judgment.

```quint tab_coordination/tabs.qnt +=
action signIn(r: int): bool = all {
  browserSession.tag == Own,
  not(valid) or server.revision == MaxRevision,
  cause' = if (valid) Replaced else cause,
  val s = { tag: Other, revision: r, deadline: clock + IdleTimeout }
  all {
    browserSession' = s,
    update(send(tabs, 0, Renewed(s))),
  },
  clock' = clock, server' = server, reachable' = reachable,
  logoutPending' = logoutPending, endRecord' = endRecord, logoutFrom' = logoutFrom, logoutSettled' = logoutSettled,
  history' = { ...history, bySignIn: history.bySignIn or cause == Expired },
}
```

A tick moves the clock once no running tab owes a step and no logout is in flight. The session expires when the clock
reaches its deadline. The server becomes reachable or unreachable for the next tick, and every tab may confirm again.

```quint tab_coordination/tabs.qnt +=
  action tick(b: bool): bool = all {
    clock < LastTick,
    logoutFrom == 0,
    Tabs.forall(t => not(due(tabs.get(t)))),
    val expires = valid and clock + 1 >= server.deadline
    all {
      clock' = clock + 1,
      cause' = if (expires) Expired else cause,
      update(tabs.keys().mapBy(t => {
        val w = tabs.get(t)
        val counts = w.awake and w.ending == Live and (expires or ((cause == Expired or cause == LoggedOut) and reachable))
        { ...w, readThisTick: false, ticksSinceEnd: if (counts and w.ticksSinceEnd <= EndBound) w.ticksSinceEnd + 1 else w.ticksSinceEnd }
      })),
    },
    reachable' = b,
    server' = server, browserSession' = browserSession,
    logoutPending' = logoutPending, endRecord' = endRecord, logoutFrom' = logoutFrom, logoutSettled' = logoutSettled,
    history' = if (valid and clock + 1 >= server.deadline)
      { ...history, clean: not(history.unresolved), byLogout: false, bySignIn: false }
    else history,
  }

  action step = {
    nondet t = Tabs.oneOf()
    nondet lost = Set(true, false).oneOf()
    nondet late = Set(true, false).oneOf()
    nondet b = Set(true, false).oneOf()
    any {
      all { hideAtDeadline(t), sharedUnchanged },
      all { sendRead(t), sharedUnchanged },
      receiveRead(t),
      receiveReport(t),
      nondet m = tabs.get(t).inbox.union(Set(EndedMessage(false))).oneOf()
      all { deliver(t, m), sharedUnchanged },
      renew(t, lost),
      logout(t),
      all { suspend(t), sharedUnchanged },
      all { resume(t), sharedUnchanged },
      serveLogout(lost, late),
      signIn(MaxRevision + 1),
      tick(b),
    }
  }
```

## Claims

SPEC-SESSION-044, 046, 059, 055, 049 and 050 are flags `update` raises when a step changes a tab as the claim forbids:
a held revision lower than before or of another session; content shown again other than on handling a usable answer
to a confirmation started after it was hidden; the expired state entered unless the session expired while no logout
of it was unresolved; the signed-out notice entered after such an expiry that no logout or new sign-in has followed;
an ended view that changes or shows content or the warning; and the warning opened other than
on handling a usable answer that describes the held snapshot, at a server time in its warning period.

```quint tab_coordination/tabs.qnt +=
  // SPEC-SESSION-044
  invariant heldRevisionNeverDecreases = not(broken.revision)

  // SPEC-SESSION-046
  invariant revealOnlyOnLaterConfirmation = not(broken.reveal)

  // SPEC-SESSION-059
  invariant expiredOnlyAtDeadline = not(broken.expired)

  // SPEC-SESSION-055
  invariant noticeAfterCleanExpiryOnlyIfFollowed = not(broken.notice)

  // SPEC-SESSION-049
  invariant endedViewIsFinal = not(broken.final)

  // SPEC-SESSION-050
  invariant warningOnlyOnOwnAnswer = not(broken.warning)
```

SPEC-SESSION-045 is a state invariant: no tab has ended its view while the session is valid. An ended session is never
valid again (SPEC-SESSION-011), so checking every state covers the step that ended the view. SPEC-SESSION-048 is the
bounded response: a running tab whose view is still live has spent at most `EndBound` ticks of reachable server since
its session ended.

```quint tab_coordination/tabs.qnt +=
  // SPEC-SESSION-045
  invariant noEndedViewWhileValid = Tabs.forall(t => tabs.get(t).ending != Live implies not(valid))

  // SPEC-SESSION-048
  invariant endReachesEveryTab = Tabs.forall(t =>
    tabs.get(t).ending == Live implies tabs.get(t).ticksSinceEnd <= EndBound)
```

## Witnesses

Each observation is a state some trace must reach, so the invariants are not passing over states that never happen.

```quint tab_coordination/tabs.qnt +=
  // SPEC-SESSION-044: an answer older than the snapshot the tab holds waits to be handled.
  observation olderAnswerPending = Tabs.exists(t => tabs.get(t).ending == Live and match tabs.get(t).read.answer {
    | Usable(st) => st.snapshot.tag == Own and st.snapshot.revision < tabs.get(t).held.revision
    | _ => false
  })

  // SPEC-SESSION-044: another session's snapshot waits in a live tab's inbox.
  observation foreignSnapshotPending = Tabs.exists(t => tabs.get(t).ending == Live
    and tabs.get(t).inbox.exists(m => match m { | Renewed(s) => s.tag != Own | _ => false }))

  // SPEC-SESSION-045: a confirmation went unanswered while the session is valid.
  observation unansweredWhileValid = valid and Tabs.exists(t => tabs.get(t).read.answer == Unanswered)

  // SPEC-SESSION-045: a logout's outcome is unknown while the session is valid.
  observation logoutOutcomeUnknown = valid and Tabs.exists(t => tabs.get(t).report == LogoutUnknown)

  // SPEC-SESSION-046: a usable answer to a confirmation started before the content was hidden waits.
  observation staleAnswerWhileHidden = Tabs.exists(t => tabs.get(t).ending == Live and tabs.get(t).hidden
    and usableOwn(tabs.get(t).read) and not(tabs.get(t).read.sentWhileHidden))

  // SPEC-SESSION-059, SPEC-SESSION-048: a tab shows the expired state.
  observation expiredShown = Tabs.exists(t => tabs.get(t).ending == ExpiredState)

  // SPEC-SESSION-059, SPEC-SESSION-048: a tab shows the signed-out notice after a logout.
  observation signedOut = Tabs.exists(t => tabs.get(t).ending == SignedOutNotice) and cause == LoggedOut

  // SPEC-SESSION-059: a tab shows the signed-out notice after its session reached its deadline during a logout.
  observation signedOutAtDeadlineDuringLogout = cause == Expired and not(history.clean)
    and Tabs.exists(t => tabs.get(t).ending == SignedOutNotice)

  // SPEC-SESSION-055: the passive tab shows the signed-out notice after a clean expiry that a logout followed.
  observation noticeAfterExpiryThenLogout = cause == Expired and history.clean and history.byLogout
    and tabs.get(Passive).ending == SignedOutNotice

  // SPEC-SESSION-055: the passive tab shows the signed-out notice after a clean expiry that a new sign-in followed.
  observation noticeAfterExpiryThenSignIn = cause == Expired and history.clean and history.bySignIn
    and tabs.get(Passive).ending == SignedOutNotice

  // SPEC-SESSION-059, SPEC-SESSION-055: a tab shows the expired state after a clean expiry that followed a lost logout
  // which a confirmation resolved.
  observation expiredAfterResolvedLogout = cause == Expired and history.clean and history.resolved
    and Tabs.exists(t => tabs.get(t).ending == ExpiredState)

  // SPEC-SESSION-048: the clock reached its last tick after a logout ended the session.
  observation clockPastLogout = cause == LoggedOut and clock == LastTick

  // SPEC-SESSION-048: the clock reached its last tick after the session expired.
  observation clockPastExpiry = cause == Expired and clock == LastTick

  // SPEC-SESSION-048: the session ended while a tab of it was suspended.
  observation endedWhileSuspended = not(valid) and Tabs.exists(t => not(tabs.get(t).awake) and tabs.get(t).ending == Live)

  // SPEC-SESSION-049: a usable answer reached a tab whose view had ended.
  observation answerAfterEndedView = Tabs.exists(t => tabs.get(t).ending != Live and usableOwn(tabs.get(t).read))

  // SPEC-SESSION-050: a tab opened the warning.
  observation warningOpened = Tabs.exists(t => tabs.get(t).warning)

  // SPEC-SESSION-050: the session was renewed while a tab's warning was open for an older snapshot.
  observation renewedUnderWarning = Tabs.exists(t => tabs.get(t).warning and server.revision > tabs.get(t).held.revision)
```

A named example keeps one outcome checked that random traces reach too rarely: content a tab hid is shown again. The
passive tab is suspended while the active tab renews; it resumes past the deadline it holds, hides its content before
it handles the queued renewal, and shows the content again on its own confirmation's usable answer.

```quint tab_coordination/tabs.qnt +=
  // SPEC-SESSION-046
  run resumedTabShowsContentAgainTest =
    init
      .then(tick(true))
      .then(all { suspend(Passive), sharedUnchanged })
      .then(all { sendRead(Active), sharedUnchanged })
      .then(receiveRead(Active))
      .then(renew(Active, false))
      .then(receiveReport(Active))
      .then(tick(true))
      .then(all { resume(Passive), sharedUnchanged })
      .then(all { hideAtDeadline(Passive), sharedUnchanged })
      .then(all { sendRead(Passive), sharedUnchanged })
      .then(receiveRead(Passive))
      .expect(everRevealed and not(tabs.get(Passive).hidden) and tabs.get(Passive).held.revision == 2)
}
```
