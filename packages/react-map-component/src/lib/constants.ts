import type { MapHostControlName, MapSearchEndDetail, MapTrackDetail } from '#lib/types.ts';

export const fetchTimeoutMs = 10_000;
export const mapDataLayerStorageKeyPrefix = 'scx-map-data-layer:';
export const mapFilterStorageKeyPrefix = 'scx-map-filter:';
export const mapMissedViewsStorageKeyPrefix = 'scx-map-missed-views:';
export const mapPointsStorageKeyPrefix = 'scx-map-points:';
export const mapRasterStorageKeyPrefix = 'scx-map-raster:';
export const mapScopeStorageKeyPrefix = 'scx-map-scope:';
export const mapViewportStorageKeyPrefix = 'scx-map-viewport:';
export const mapTrackEventName = 'map:track';
export const mapControlEventName = 'map:control';
export const mapOpenEventName = 'map:open';
export const mapPrefetchEventName = 'map:prefetch';
export const mapSearchEndEventName = 'map:search-end';
export const mapSyncEventName = 'map:sync';
export const mapViewAttribute = 'data-map-view';
export const mapActiveAttribute = 'data-active';
export const mapSettledAttribute = 'data-map-settled';
export const mapInsetProperty = '--map-inset-bottom';
export const mapPageHiddenProperty = '--map-page-hidden';
export const mapPointPreviewProperty = '--map-point-preview';
export const mapPopupEasePaddingPx = 180;

export function getHostControlClassName(name: MapHostControlName) {
	return `map-ctrl-${name}`;
}

export const mapControlClassName = {
	filter: 'map-ctrl-filter',
	filterRating: 'map-filter-rating',
	metrics: 'map-ctrl-metrics',
	pin: 'map-pin',
	popupHeading: 'map-popup-heading',
	popupTitle: 'map-popup-title',
	scopeBar: 'map-scope-bar',
	scopeName: 'map-scope-name',
	scopeToggle: 'map-scope-toggle',
} as const;

export const defaultMapMessages = {
	copyCoordinatesLabel: 'Copy coordinates',
	enterAriaLabel: 'Open map',
	errorMessage: 'This map stopped working. Reloading the page should bring it back.',
	exitAriaLabel: 'Close map',
	expandAriaLabel: 'Expand map',
	filterAny: 'Any',
	filterCountOf: 'of',
	filterMenuActiveAriaLabel: 'Filters, active',
	filterMenuAriaLabel: 'Filters',
	filterReset: 'Reset',
	filterTitle: 'Filter',
	openGoogleMapsLabel: 'Open in Google Maps',
	openStreetViewLabel: 'Open in Street View',
	point: 'Point',
	points: 'Points',
	popupCloseAriaLabel: 'Close popup',
	popupDescriptionAriaLabel: 'Description',
	popupMoreLabel: 'Read more',
	precisionError: 'Coordinates for this point are only a guess!',
	precisionWarning: 'Coordinates for this point are imprecise!',
	ratingFilterAriaLabel: 'Minimum rating',
	ratingFilterLabel: 'Rating',
	scopeAriaLabel: 'Showing only',
	scopeClearAriaLabel: 'Show all points',
	scopeOffAriaLabel: 'Showing all points, not only',
	scopeRestoreAriaLabel: 'Show only these points',
	searchCloseAriaLabel: 'Close search',
	searchEmpty: 'No match found',
	searchGoTo: 'Go to',
	searchKindLocation: 'Location',
	searchKindPin: 'Coordinates',
	searchKindRegion: 'Region',
	searchKindSeries: 'Series',
	searchKindTheme: 'Theme',
	searchLabel: 'Search map',
	searchListAriaLabel: 'Search results',
	searchResult: 'result',
	searchResults: 'results',
	statusFilterAriaLabel: 'Status',
	unsupportedMessage: "This map needs WebGL2, which this browser doesn't support.",
} as const;

declare global {
	interface DocumentEventMap {
		[mapControlEventName]: CustomEvent<{ name: MapHostControlName }>;
		[mapOpenEventName]: CustomEvent<{ url: string }>;
		[mapPrefetchEventName]: CustomEvent<{ url: string }>;
		[mapSearchEndEventName]: CustomEvent<MapSearchEndDetail>;
		[mapSyncEventName]: Event;
		[mapTrackEventName]: CustomEvent<MapTrackDetail>;
	}
}
