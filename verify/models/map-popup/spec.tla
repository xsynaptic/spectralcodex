---- MODULE spec ----
\* One map, one popup; MapLibre's camera as its movement scheduler runs it
\* Models packages/react-map-component/src/host/host-click.ts
\* Models packages/react-map-component/src/host/host-click-factory.ts
\* Models packages/react-map-component/src/store/store-factory.ts
\* Models packages/react-map-component/src/host/host-inset.ts
\* Models packages/react-map-component/src/targets/targets.tsx
\* Models packages/react-map-component/src/canvas/canvas-events.ts
\* Engine maplibre-gl 6.23 src/ui/camera_movement_scheduler.ts and src/ui/handler_manager.ts
EXTENDS Naturals

VARIABLES cam, gesture, reduced
vars == <<cam, gesture, reduced>>

\* cam: the store's surface as the popup sees it (an overlay reads as none), the once('moveend') reveals still waiting, and whether a segment runs
Cams == [popup: {"none", "shown", "hidden"}, reveals: 0..2, ease: BOOLEAN]

TypeOK ==
    /\ cam \in Cams
    /\ gesture \in BOOLEAN
    /\ reduced \in BOOLEAN

\* setPopupVisible(true), which leaves no surface alone
Reveal(p) == IF p = "none" THEN "none" ELSE "shown"

\* moveend reaches every once listener, each removed as it runs
MoveEnd(c) == [c EXCEPT !.popup = IF c.reveals > 0 THEN Reveal(c.popup) ELSE c.popup, !.reveals = 0]

\* scheduler.interrupt(): a running segment ends where it is and fires moveend
Stop(c) == IF c.ease THEN MoveEnd([c EXCEPT !.ease = FALSE]) ELSE c

\* easeTo interrupts first; a duration of 0 runs its frame and its moveend within the call
EaseTo(c, isInstant) ==
    LET t == Stop(c)
    IN IF isInstant THEN MoveEnd(t) ELSE [t EXCEPT !.ease = TRUE]

Hide(c) == [c EXCEPT !.popup = IF c.popup = "none" THEN "none" ELSE "hidden"]
Listen(c) == [c EXCEPT !.reveals = IF c.reveals < 2 THEN c.reveals + 1 ELSE 2]

\* easeToPopup: stop, hide, listen, then ease
EaseToPopup(c) == EaseTo(Listen(Hide(Stop(c))), reduced)

Init ==
    /\ cam = [popup |-> "none", reveals |-> 0, ease |-> FALSE]
    /\ gesture = FALSE
    /\ reduced \in BOOLEAN

\* A click on a Point that is not a target, or a search pick: applyClick, then easeToPopup
YouPickAPlace ==
    /\ cam' = EaseToPopup([cam EXCEPT !.popup = "shown"])
    /\ UNCHANGED <<gesture, reduced>>

\* A click on one of several targets: applyClick, with no ease
YouClickATarget ==
    /\ cam' = [cam EXCEPT !.popup = "shown"]
    /\ UNCHANGED <<gesture, reduced>>

\* An empty click, the popup's close, an overlay opening, a filter change, or map:sync bringing a new view
YouClearTheSelection ==
    /\ cam.popup # "none"
    /\ cam' = [cam EXCEPT !.popup = "none"]
    /\ UNCHANGED <<gesture, reduced>>

\* fitView, expandCluster, easeToPin or applyHostInset's jump, which ends within its call as a duration of 0 does; a fit already in view or the first fit has a duration of 0
TheMapMovesItself ==
    /\ \E isInstant \in BOOLEAN: cam' = EaseTo(cam, isInstant \/ reduced)
    /\ UNCHANGED <<gesture, reduced>>

\* A drag, pinch or wheel; each frame with a change calls camera.stop()
YouMoveTheMap ==
    /\ gesture' = TRUE
    /\ cam' = Stop(cam)
    /\ UNCHANGED reduced

\* The handler manager's end: an inertial easeTo, or its own moveend
YouLetGoOfTheMap ==
    /\ gesture
    /\ gesture' = FALSE
    /\ \E hasInertia \in BOOLEAN:
         cam' = IF hasInertia /\ ~reduced THEN EaseTo(cam, FALSE) ELSE MoveEnd(cam)
    /\ UNCHANGED reduced

\* The segment's last frame, then its moveend
TheEaseEnds ==
    /\ cam.ease
    /\ cam' = MoveEnd([cam EXCEPT !.ease = FALSE])
    /\ UNCHANGED <<gesture, reduced>>

Next ==
    \/ YouPickAPlace
    \/ YouClickATarget
    \/ YouClearTheSelection
    \/ TheMapMovesItself
    \/ YouMoveTheMap
    \/ YouLetGoOfTheMap
    \/ TheEaseEnds

Spec == Init /\ [][Next]_vars

\* A hidden popup always has a moveend coming that reveals it, so at rest a popup is shown
HiddenUntilTheEaseEnds == cam.popup = "hidden" => (cam.ease /\ cam.reveals > 0)

====
