import { MercatorCoordinate } from 'maplibre-gl';

const arcBend = 0.2;
const arcSteps = 32;

// Mercator space keeps the bow looking the same at any latitude
function sampleArc(from: MercatorCoordinate, to: MercatorCoordinate): Array<[number, number]> {
	const chordX = to.x - from.x;
	const chordY = to.y - from.y;
	const control = new MercatorCoordinate(
		(from.x + to.x) / 2 + chordY * arcBend,
		(from.y + to.y) / 2 - chordX * arcBend,
	);

	return Array.from({ length: arcSteps + 1 }, (_, step) => {
		const progress = step / arcSteps;
		const remaining = 1 - progress;

		function getAxis(axis: 'x' | 'y') {
			return (
				remaining ** 2 * from[axis] +
				2 * remaining * progress * control[axis] +
				progress ** 2 * to[axis]
			);
		}

		return new MercatorCoordinate(getAxis('x'), getAxis('y')).toLngLat().toArray();
	});
}

// MapLibre's Mercator y grows southward, so the larger y is the southern end
function isWestOf(point: MercatorCoordinate, other: MercatorCoordinate) {
	return point.x === other.x ? point.y > other.y : point.x < other.x;
}

// Bowing west to east keeps a line curving the same way whichever end it starts from
export function getArcCoordinates(from: [number, number], to: [number, number]) {
	const fromPoint = MercatorCoordinate.fromLngLat(from);
	const toPoint = MercatorCoordinate.fromLngLat(to);

	if (isWestOf(fromPoint, toPoint)) return sampleArc(fromPoint, toPoint);

	return sampleArc(toPoint, fromPoint).reverse();
}
