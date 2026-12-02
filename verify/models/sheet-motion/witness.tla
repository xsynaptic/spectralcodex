---- MODULE witness ----
EXTENDS spec, Naturals, Sequences

VARIABLE at

\* The root's data-atlas and data-atlas-sheet, the pane's data-grabbing and inline translate, then scx-atlas-sheet-rest
Observed == [
    atlas |-> sheetOn,
    sheet |-> IF rest = "raised" THEN "" ELSE rest,
    grabbing |-> grabbing,
    translated |-> translated,
    stored |-> pref]

\* A Playwright expect retries until the browser finishes its slides
Settled == slide = "none"

Path == <<
    [step |-> "Init",              seen |-> [atlas |-> TRUE,  sheet |-> "half",    grabbing |-> FALSE, translated |-> FALSE, stored |-> "half"]],
    [step |-> "YouPressTheHandle", seen |-> [atlas |-> TRUE,  sheet |-> "half",    grabbing |-> TRUE,  translated |-> FALSE, stored |-> "half"]],
    [step |-> "YouDragTheHandle",  seen |-> [atlas |-> TRUE,  sheet |-> "half",    grabbing |-> TRUE,  translated |-> TRUE,  stored |-> "half"]],
    [step |-> "YouLetGo",          seen |-> [atlas |-> TRUE,  sheet |-> "",        grabbing |-> FALSE, translated |-> FALSE, stored |-> "raised"]],
    [step |-> "YouPressAKey",      seen |-> [atlas |-> TRUE,  sheet |-> "half",    grabbing |-> FALSE, translated |-> FALSE, stored |-> "half"]],
    [step |-> "YouPressAKey",      seen |-> [atlas |-> TRUE,  sheet |-> "lowered", grabbing |-> FALSE, translated |-> FALSE, stored |-> "half"]],
    [step |-> "YouPressClose",     seen |-> [atlas |-> FALSE, sheet |-> "",        grabbing |-> FALSE, translated |-> FALSE, stored |-> "half"]]
>>

Step(name) ==
    CASE name = "YouPressTheHandle" -> YouPressTheHandle
      [] name = "YouDragTheHandle" -> YouDragTheHandle
      [] name = "YouLetGo" -> YouLetGo
      [] name = "YouPressAKey" -> YouPressAKey
      [] name = "YouPressClose" -> YouPressClose

\* The e2e spec's phone viewport, which has the half rest
WitnessInit == Init /\ hasHalf /\ at = 1 /\ Observed = Path[1].seen

WitnessNext ==
    \/ /\ ~Settled
       /\ TheSlideEnds
       /\ UNCHANGED at
    \/ /\ Settled
       /\ Observed = Path[at].seen
       /\ at < Len(Path)
       /\ Step(Path[at + 1].step)
       /\ at' = at + 1

WitnessSpec == WitnessInit /\ [][WitnessNext]_<<vars, at>>

PathNotReplayed == ~(at = Len(Path) /\ Settled /\ Observed = Path[at].seen)

====
