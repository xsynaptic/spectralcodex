import type { LngLatLike, Map as MaplibreMap } from 'maplibre-gl';

type CameraMap = Pick<MaplibreMap, 'getCenter' | 'getContainer' | 'getZoom' | 'project'>;

const cameraZoomDefault = 14;
const cameraZoomMax = 17;
const cameraZoomMin = 12;

export function getCameraZoom(zoom: number, fitZoom: number) {
	const limit = Math.min(fitZoom, cameraZoomMax);

	if (zoom > limit) return limit;
	if (zoom < cameraZoomMin) return Math.min(limit, cameraZoomDefault);

	return zoom;
}

const easeDurationBase = 450;
const easeDurationPerZoomLevel = 200;
const easeDurationPerScreen = 250;
const easeDurationMax = 1800;

// fallow-ignore-next-line test-only-export -- The scaling and its cap are tested without a live map
export function getEaseDuration(zoomLevels: number, screens: number) {
	return Math.min(
		easeDurationMax,
		easeDurationBase +
			Math.abs(zoomLevels) * easeDurationPerZoomLevel +
			screens * easeDurationPerScreen,
	);
}

function getScreensTo(map: CameraMap, center: LngLatLike) {
	const from = map.project(map.getCenter());
	const to = map.project(center);

	return Math.hypot(to.x - from.x, to.y - from.y) / map.getContainer().clientWidth;
}

export function getCameraEase(map: CameraMap, center: LngLatLike, zoom: number) {
	return {
		center,
		duration: getEaseDuration(zoom - map.getZoom(), getScreensTo(map, center)),
		zoom,
	};
}
