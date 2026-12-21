import type { LngLat } from 'maplibre-gl';

import { coordinatesPrecision } from '@spectralcodex/shared/constants';

type Coordinates = Pick<LngLat, 'lat' | 'lng'>;

const precision = import.meta.env.DEV
	? coordinatesPrecision.frontmatter
	: coordinatesPrecision.published;
const latitudeMax = 90;
const longitudeMax = 180;
const decimalPairPattern = /^\[?\s*([+-]?\d{1,3}\.\d+)(?:\s*,\s*|\s+)([+-]?\d{1,3}\.\d+)\s*\]?$/;
const degreesPairPattern = /^(.+?[NSEW])[\s,]*(\d.+[NSEW])$/;
const degreesPattern =
	/^(\d{1,3})°\s*(?:(\d{1,2}(?:\.\d+)?)['’′]\s*(?:(\d{1,2}(?:\.\d+)?)["”″]\s*)?)?([NSEW])$/;
const coordinatesLikePattern = /\d\.\d.*\d\.\d|\d\s*°/;

export function roundCoordinates({ lat, lng }: Coordinates): Coordinates {
	return {
		lat: Number(lat.toFixed(precision)),
		lng: Number(lng.toFixed(precision)),
	};
}

export function formatCoordinates(coordinates: Coordinates) {
	const { lat, lng } = roundCoordinates(coordinates);

	return `${String(lat)}, ${String(lng)}`;
}

function getValidCoordinates(lat: number, lng: number): Coordinates | undefined {
	if (Math.abs(lat) > latitudeMax || Math.abs(lng) > longitudeMax) return;

	return { lat, lng };
}

function parseDecimalPair(text: string) {
	const match = decimalPairPattern.exec(text);

	if (!match) return;

	const first = Number(match[1]);
	const second = Number(match[2]);

	return Math.abs(first) > latitudeMax
		? getValidCoordinates(second, first)
		: getValidCoordinates(first, second);
}

function parseDegrees(text: string) {
	const match = degreesPattern.exec(text);

	if (!match) return;

	const [, degrees, minutes = '0', seconds = '0', hemisphere = ''] = match;

	if (Number(minutes) >= 60 || Number(seconds) >= 60) return;

	const value = Number(degrees) + Number(minutes) / 60 + Number(seconds) / 3600;

	return {
		isLatitude: 'NS'.includes(hemisphere),
		value: 'SW'.includes(hemisphere) ? -value : value,
	};
}

function parseDegreesPair(text: string) {
	const match = degreesPairPattern.exec(text.toUpperCase());

	if (!match) return;

	const first = parseDegrees(match[1] ?? '');
	const second = parseDegrees(match[2] ?? '');

	if (!first || !second || first.isLatitude === second.isLatitude) return;

	return first.isLatitude
		? getValidCoordinates(first.value, second.value)
		: getValidCoordinates(second.value, first.value);
}

export function parseCoordinates(text: string) {
	const trimmed = text.trim();

	return parseDecimalPair(trimmed) ?? parseDegreesPair(trimmed);
}

export function isCoordinatesLike(text: string) {
	return coordinatesLikePattern.test(text);
}
