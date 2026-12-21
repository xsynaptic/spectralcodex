import { LngLatBounds } from 'maplibre-gl';

type Position = [longitude: number, latitude: number];

const targetInViewZoomMin = 10;

export function getTargetBounds(positions: ReadonlyArray<Position>) {
	if (positions.length === 0) return;

	const bounds = new LngLatBounds();

	for (const position of positions) bounds.extend(position);

	return bounds.toArray();
}

export function isInView(
	points: ReadonlyArray<{ x: number; y: number }>,
	frame: Record<'bottom' | 'left' | 'right' | 'top', number>,
	zoom: number,
) {
	if (points.length === 0 || zoom < targetInViewZoomMin) return false;

	return points.every(
		({ x, y }) => x >= frame.left && x <= frame.right && y >= frame.top && y <= frame.bottom,
	);
}
