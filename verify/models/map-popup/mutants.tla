---- MODULE mutants ----
EXTENDS spec

\* The listener added before map.stop(), so the running ease's moveend takes it
ListenBeforeStop(c) == EaseTo(Hide(Stop(Listen(c))), reduced)

\* The listener added after easeTo, so a reduced-motion ease's moveend has passed
ListenAfterEase(c) == Listen(EaseTo(Hide(Stop(c)), reduced))

\* setPopupVisible with no effect, as if the reveal set a field the popup no longer reads
RevealShowsNothing(p) == p

====
