import type { LngLat } from 'maplibre-gl';

type Coordinates = Pick<LngLat, 'lat' | 'lng'>;

export function getGoogleMapsUrl({ lat, lng }: Coordinates) {
	const url = new URL('https://www.google.com/maps/search/');

	url.searchParams.set('api', '1');
	url.searchParams.set('query', `${String(lat)},${String(lng)}`);

	return url.href;
}

export function getStreetViewUrl({ lat, lng }: Coordinates) {
	const url = new URL('https://www.google.com/maps/@');

	url.searchParams.set('api', '1');
	url.searchParams.set('map_action', 'pano');
	url.searchParams.set('viewpoint', `${String(lat)},${String(lng)}`);

	return url.href;
}
