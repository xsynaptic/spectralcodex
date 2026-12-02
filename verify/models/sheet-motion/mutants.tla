---- MODULE mutants ----
EXTENDS spec

\* holdSheet without its getAnimations check, so a press mid-slide grabs
HoldIgnoresTheSlide == TRUE

\* moveSheet without motion = { kind: 'slide', move }
SlideLeavesTheMotion == motion' = motion

\* resetSheet without cancelling the slide
ResetLeavesTheSlide == slide

\* resetSheet without motion = undefined, so a drag outlives it
ResetKeepsTheMotion == motion

\* setFlag(false) without resetSheet
CloseLeavesTheSheet ==
    /\ sheetOn' = FALSE
    /\ closing' = FALSE
    /\ UNCHANGED <<rest, grabbing, translated, slide, motion>>

\* setSheet without removing data-grabbing
LandKeepsTheGrab == grabbing' = grabbing

\* moveSheet without its readSheetRests check
LandIgnoresTheGate(r) == r

====
