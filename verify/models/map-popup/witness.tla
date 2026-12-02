---- MODULE witness ----
EXTENDS spec, Naturals, Sequences

VARIABLE at

\* Whether a .maplibregl-popup is open, and whether it carries map-popup-hidden
Observed == [popup |-> cam.popup]

\* A Playwright expect retries until the camera comes to rest
Settled == ~cam.ease /\ ~gesture

Path == <<
    [step |-> "Init",                 seen |-> [popup |-> "none"]],
    [step |-> "YouPickAPlace",        seen |-> [popup |-> "shown"]],
    [step |-> "YouClearTheSelection", seen |-> [popup |-> "none"]],
    [step |-> "YouPickAPlace",        seen |-> [popup |-> "shown"]]
>>

Step(name) ==
    CASE name = "YouPickAPlace" -> YouPickAPlace
      [] name = "YouClearTheSelection" -> YouClearTheSelection

WitnessInit == Init /\ at = 1 /\ Observed = Path[1].seen

WitnessNext ==
    \/ /\ ~Settled
       /\ TheEaseEnds
       /\ UNCHANGED at
    \/ /\ Settled
       /\ Observed = Path[at].seen
       /\ at < Len(Path)
       /\ Step(Path[at + 1].step)
       /\ at' = at + 1

WitnessSpec == WitnessInit /\ [][WitnessNext]_<<vars, at>>

PathNotReplayed == ~(at = Len(Path) /\ Settled /\ Observed = Path[at].seen)

====
