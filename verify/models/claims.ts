export interface ModelClaims {
	// An invariant that prints `<<"reached", member>>` the first time a state reaches each member; an `ASSUME` in the spec prints `<<"contract", size>>`
	contract?: string;
	// Rules that break today, kept running until each bug is fixed or settled, then moved to holds
	findings: Array<{ isTemporal?: boolean; rule: string }>;
	holds: Array<string>;
	mutants: Array<{ mutant: string; replace: string; rule: string }>;
	properties: Array<string>;
}

export const claims = {
	atlas: {
		findings: [],
		holds: [
			'TypeOK',
			'SheetOnlyOnPhonePlaces',
			'HalfOnlyOnTallScreens',
			'ModeRemembered',
			'MapWakesWhenShown',
		],
		mutants: [
			{ mutant: 'ArrivalIgnoresLayout', replace: 'ArrivalRest', rule: 'SheetOnlyOnPhonePlaces' },
			{ mutant: 'SetFlagForgetsTheTab', replace: 'SetFlag', rule: 'ModeRemembered' },
			{ mutant: 'SettleIgnoresTheGate', replace: 'LandedRest', rule: 'HalfOnlyOnTallScreens' },
			{ mutant: 'DirectiveLooksOnce', replace: 'IslandAfter', rule: 'MapWakesWhenShown' },
			{ mutant: 'SwapKeepsTheFlag', replace: 'ArrivalFlag', rule: 'ModeRemembered' },
			{ mutant: 'CloseOutlivesTheRestore', replace: 'RestoredClosing', rule: 'ModeRemembered' },
		],
		properties: [],
	},
	'map-popup': {
		findings: [],
		holds: ['TypeOK', 'HiddenUntilTheEaseEnds'],
		mutants: [
			{ mutant: 'ListenBeforeStop', replace: 'EaseToPopup', rule: 'HiddenUntilTheEaseEnds' },
			{ mutant: 'RevealShowsNothing', replace: 'Reveal', rule: 'HiddenUntilTheEaseEnds' },
			{ mutant: 'ListenAfterEase', replace: 'EaseToPopup', rule: 'HiddenUntilTheEaseEnds' },
		],
		properties: [],
	},
	'map-scope': {
		findings: [],
		holds: ['TypeOK', 'LocationKeepsOrClearsTheScope', 'ScopeHeldWhileOff', 'ScopeOnWhenAsked'],
		mutants: [
			{
				mutant: 'FailureForgetsThePending',
				replace: 'FailedFetch',
				rule: 'LocationKeepsOrClearsTheScope',
			},
			{
				mutant: 'ResolveForgetsTheEarlier',
				replace: 'ResolveScope',
				rule: 'LocationKeepsOrClearsTheScope',
			},
			{
				mutant: 'EveryLocationKeepsTheScope',
				replace: 'KeepsTheScope',
				rule: 'LocationKeepsOrClearsTheScope',
			},
			{ mutant: 'TheToggleIgnoresThePending', replace: 'CanSwitch', rule: 'ScopeHeldWhileOff' },
			{ mutant: 'OffScopeStillDecides', replace: 'DecidesTheScope', rule: 'ScopeHeldWhileOff' },
			{ mutant: 'ResyncReappliesTheView', replace: 'IsSameView', rule: 'ScopeHeldWhileOff' },
			{ mutant: 'MapForgetsTheRestore', replace: 'ScopeRestored', rule: 'ScopeOnWhenAsked' },
			{ mutant: 'ReloadForgetsTheScope', replace: 'SavedScope', rule: 'ScopeOnWhenAsked' },
			{
				mutant: 'ReloadForgetsThePending',
				replace: 'SavedScope',
				rule: 'LocationKeepsOrClearsTheScope',
			},
			{
				mutant: 'SleepingMapMissesThePages',
				replace: 'MissView',
				rule: 'LocationKeepsOrClearsTheScope',
			},
		],
		properties: [],
	},
	'sheet-motion': {
		findings: [],
		holds: [
			'TypeOK',
			'GrabbedOnlyWhileHeld',
			'TranslatedOnlyWhileGrabbed',
			'SlideLands',
			'ClosedSheetAtRest',
			'HalfOnlyWithRoom',
		],
		mutants: [
			{ mutant: 'HoldIgnoresTheSlide', replace: 'CanHold', rule: 'SlideLands' },
			{ mutant: 'SlideLeavesTheMotion', replace: 'SlideMotion', rule: 'SlideLands' },
			{ mutant: 'ResetLeavesTheSlide', replace: 'CancelledSlide', rule: 'SlideLands' },
			{
				mutant: 'ResetKeepsTheMotion',
				replace: 'StoppedMotion',
				rule: 'TranslatedOnlyWhileGrabbed',
			},
			{ mutant: 'CloseLeavesTheSheet', replace: 'CloseSheet', rule: 'ClosedSheetAtRest' },
			{ mutant: 'LandKeepsTheGrab', replace: 'Ungrab', rule: 'GrabbedOnlyWhileHeld' },
			{ mutant: 'LandIgnoresTheGate', replace: 'Landed', rule: 'HalfOnlyWithRoom' },
		],
		properties: [],
	},
} satisfies Record<string, ModelClaims>;
