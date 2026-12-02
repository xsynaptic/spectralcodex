---- MODULE spec ----
\* One phone, one place page in the sheet: the grab, drag and slide under the atlas model's single slide step
\* Models src/lib/atlas/atlas-sheet.ts
\* Models src/components/atlas/atlas-sheet-handle.ts
\* Models src/lib/atlas/atlas-intent.ts
\* Models src/lib/atlas/atlas-mode.ts
\* Sync commit 7efe8b5c

VARIABLES rest, grabbing, translated, slide, motion, press, closing, sheetOn, hasHalf, pref
vars == <<rest, grabbing, translated, slide, motion, press, closing, sheetOn, hasHalf, pref>>

Rests == {"raised", "half", "lowered"}

TypeOK ==
    /\ rest \in Rests
    \* The pane's data-grabbing
    /\ grabbing \in BOOLEAN
    \* The pane's inline translate, left by a drag
    /\ translated \in BOOLEAN
    \* The target of the one animation on the pane, or none
    /\ slide \in Rests \cup {"none"}
    \* atlas-sheet.ts's motion; it outlives a swap, so it can name a pane that is gone
    /\ motion \in {"none", "drag", "slide"}
    \* The handle's #press, holding the drag it grabbed, whose rests grabSheet read as the press began
    /\ press \in {"none", "withHalf", "withoutHalf"}
    \* closeAtlas awaiting its slide, with isClosing set
    /\ closing \in BOOLEAN
    /\ sheetOn \in BOOLEAN
    /\ hasHalf \in BOOLEAN
    /\ pref \in {"half", "raised"}

RestsOn(h) == IF h THEN Rests ELSE {"raised", "lowered"}
Preferred == IF hasHalf THEN pref ELSE "raised"

\* holdSheet's getAnimations check
CanHold == slide = "none"

\* moveSheet's early returns, which only a tap on the map meets
\* A release, a key and Enter always start a slide: a live drag, an ungrabbed pane and a closed sheet each rule them out
Starts(r) == ~(r = rest /\ ~grabbing) /\ CanHold

\* motion = { kind: 'slide', move }, which drops any drag
SlideMotion == motion' = "slide"

\* moveSheet up to its await
StartSlide(r) ==
    /\ grabbing' = TRUE
    /\ slide' = r
    /\ SlideMotion

MoveSheet(r) ==
    IF Starts(r)
    THEN StartSlide(r)
    ELSE UNCHANGED <<grabbing, slide, motion>>

\* What the slide's cancel() leaves on the pane
CancelledSlide == "none"

\* What resetSheet leaves in motion
StoppedMotion == "none"

\* resetSheet
Reset ==
    /\ slide' = CancelledSlide
    /\ motion' = StoppedMotion
    /\ translated' = FALSE
    /\ rest' = "raised"
    /\ grabbing' = FALSE

\* storeSheetRest
Commit(r) == pref' = IF r = "lowered" THEN pref ELSE r

\* setFlag(false), which clears isClosing
CloseSheet ==
    /\ Reset
    /\ sheetOn' = FALSE
    /\ closing' = FALSE

\* setSheet's removeAttribute(data-grabbing)
Ungrab == grabbing' = FALSE

\* moveSheet's readSheetRests check
Landed(r) == IF r \in RestsOn(hasHalf) THEN r ELSE "raised"

Init ==
    /\ hasHalf \in BOOLEAN
    /\ pref \in {"half", "raised"}
    /\ sheetOn \in BOOLEAN
    /\ rest = IF sheetOn THEN Preferred ELSE "raised"
    /\ grabbing = FALSE
    /\ translated = FALSE
    /\ slide = "none"
    /\ motion = "none"
    /\ press = "none"
    /\ closing = FALSE

\* pointerdown on the handle, then grabSheet
YouPressTheHandle ==
    /\ sheetOn
    /\ press = "none"
    /\ CanHold
    /\ grabbing' = TRUE
    /\ motion' = "drag"
    /\ press' = IF hasHalf THEN "withHalf" ELSE "withoutHalf"
    /\ UNCHANGED <<rest, translated, slide, closing, sheetOn, hasHalf, pref>>

\* pointermove, then drag.move
YouDragTheHandle ==
    /\ press # "none"
    /\ motion = "drag"
    /\ ~translated
    /\ translated' = TRUE
    /\ UNCHANGED <<rest, grabbing, slide, motion, press, closing, sheetOn, hasHalf, pref>>

\* pointerup or pointercancel, then drag.release, moveSheet and commitRest
\* The release picks from the rests read at the press, so a half lost mid-drag can still be asked for and stored
YouLetGo ==
    /\ press # "none"
    /\ press' = "none"
    /\ IF motion = "drag"
       THEN \E r \in RestsOn(press = "withHalf"):
              /\ StartSlide(r)
              /\ IF r # rest THEN Commit(r) ELSE UNCHANGED pref
       ELSE UNCHANGED <<grabbing, slide, motion, pref>>
    /\ UNCHANGED <<rest, translated, closing, sheetOn, hasHalf>>

\* An arrow key, or Enter on the handle; #moveTo
YouPressAKey ==
    /\ sheetOn
    /\ ~grabbing
    /\ \E r \in RestsOn(hasHalf) \ {rest}:
         /\ Commit(r)
         /\ StartSlide(r)
    /\ UNCHANGED <<rest, translated, press, closing, sheetOn, hasHalf>>

\* getAtlasOpenAction's raise
YouTapThisPlaceOnTheMap ==
    /\ sheetOn
    /\ rest = "lowered"
    /\ MoveSheet(Preferred)
    /\ UNCHANGED <<rest, translated, press, closing, sheetOn, hasHalf, pref>>

\* closeAtlas; a moveSheet that returns at once resumes it in the same task
YouPressClose ==
    /\ sheetOn
    /\ IF rest = "lowered" /\ Starts("raised")
       THEN /\ closing' = TRUE
            /\ StartSlide("raised")
            /\ UNCHANGED <<rest, translated, sheetOn>>
       ELSE CloseSheet
    /\ UNCHANGED <<press, hasHalf, pref>>

\* The slide's finished promise, then moveSheet's tail and any closeAtlas waiting on it
\* A slide that is not the motion never ends: its tail returns before move.cancel(), so its fill holds the pane
TheSlideEnds ==
    /\ slide # "none"
    /\ motion = "slide"
    /\ IF closing
       THEN CloseSheet
       ELSE /\ slide' = "none"
            /\ motion' = "none"
            /\ rest' = Landed(slide)
            /\ Ungrab
            /\ translated' = FALSE
            /\ UNCHANGED <<sheetOn, closing>>
    /\ UNCHANGED <<press, hasHalf, pref>>

\* The 'enter' control: openAtlas, then openSheet
YouPressEnter ==
    /\ ~sheetOn
    /\ sheetOn' = TRUE
    /\ IF hasHalf
       THEN /\ rest' = "half"
            /\ grabbing' = FALSE
            /\ UNCHANGED <<slide, motion>>
       ELSE /\ StartSlide("lowered")
            /\ UNCHANGED rest
    /\ UNCHANGED <<translated, press, closing, hasHalf, pref>>

\* The resize listener; closing starts from lowered and ends the moment the rest moves, so no half reset meets it
YouResizeTheHeight ==
    /\ hasHalf' = ~hasHalf
    /\ IF rest = "half"
       THEN /\ Reset
            /\ UNCHANGED <<closing, sheetOn>>
       ELSE UNCHANGED <<rest, grabbing, translated, slide, motion, closing, sheetOn>>
    /\ UNCHANGED <<press, pref>>

\* A resize between sheet and split; resetSheet cancels a slide, so a waiting closeAtlas resumes and closes
YouResizeAcrossTheLayout ==
    /\ IF closing
       THEN CloseSheet
       ELSE /\ Reset
            /\ UNCHANGED <<closing, sheetOn>>
    /\ UNCHANGED <<press, hasHalf, pref>>

\* A swap: a new pane and handle, the flag kept unless closing, and the incoming root's rest
\* motion is module state, so it keeps naming the old pane's drag or slide
YouFollowALink ==
    LET on == sheetOn /\ ~closing
    IN /\ sheetOn' = on
       /\ rest' = IF on THEN Preferred ELSE "raised"
       /\ grabbing' = FALSE
       /\ translated' = FALSE
       /\ slide' = "none"
       /\ press' = "none"
       /\ closing' = FALSE
       /\ UNCHANGED <<motion, hasHalf, pref>>

Next ==
    \/ YouPressTheHandle
    \/ YouDragTheHandle
    \/ YouLetGo
    \/ YouPressAKey
    \/ YouTapThisPlaceOnTheMap
    \/ YouPressClose
    \/ TheSlideEnds
    \/ YouPressEnter
    \/ YouResizeTheHeight
    \/ YouResizeAcrossTheLayout
    \/ YouFollowALink

Spec == Init /\ [][Next]_vars

\* A stuck grab blocks every key and tap on the handle
GrabbedOnlyWhileHeld == grabbing => (slide # "none" \/ (press # "none" /\ motion = "drag"))

\* A leftover translate offsets the pane from its rest
TranslatedOnlyWhileGrabbed == translated => grabbing

\* A slide that is not the motion never lands, and its fill holds the pane for good
SlideLands == slide # "none" => motion = "slide"

ClosedSheetAtRest == ~sheetOn => (rest = "raised" /\ ~grabbing /\ slide = "none")

HalfOnlyWithRoom == rest = "half" => hasHalf

====
