import type { MapSourceItem } from '@spectralcodex/map-codec';
import type { FeatureCollection, LineString } from 'geojson';

import { getMapRowById, getMapRowUrl } from '@spectralcodex/map-codec';
import { LngLat } from 'maplibre-gl';
import * as R from 'remeda';

import type { ClusterPosition, PositionedPoint } from '#lib/clusters-factory.ts';

import { getClusterKey, getPositionedPoint } from '#lib/clusters-factory.ts';
import { getArcCoordinates } from '#source/source-arc-factory.ts';

export interface Connection {
	from: PositionedPoint;
	kind: 'link' | 'points';
	to: PositionedPoint;
}

export type ConnectionCollection = FeatureCollection<LineString, Pick<Connection, 'kind'>>;

function getPairKey(firstId: string, secondId: string) {
	return [firstId, secondId].sort((first, second) => first.localeCompare(second)).join(' ');
}

function getDistance({ from, to }: Pick<Connection, 'from' | 'to'>) {
	return new LngLat(...from.coordinates).distanceTo(new LngLat(...to.coordinates));
}

function findNearestPair(
	joined: ReadonlyArray<PositionedPoint>,
	remaining: ReadonlyArray<PositionedPoint>,
) {
	const pairs = joined.flatMap((from) => remaining.map((to) => ({ from, to })));

	return R.firstBy(pairs, getDistance);
}

// Prim's shortest tree; a star or a full web gets messy on Locations with many Points
function getPointConnections([first, ...rest]: ReadonlyArray<PositionedPoint>) {
	if (!first) return [];

	const joined = [first];
	const remaining = [...rest];
	const connections: Array<Connection> = [];

	while (remaining.length > 0) {
		const nearest = findNearestPair(joined, remaining);

		if (!nearest) break;

		remaining.splice(remaining.indexOf(nearest.to), 1);
		joined.push(nearest.to);
		connections.push({ from: nearest.from, kind: 'points', to: nearest.to });
	}

	return connections;
}

function getLinkConnections(rows: ReadonlyArray<MapSourceItem>, main: PositionedPoint) {
	const connections: Array<Connection> = [];

	for (const row of rows) {
		const { backlinks = [], id } = row.properties;

		for (const backlinkId of backlinks) {
			if (id !== main.id && backlinkId !== main.id) continue;

			const backlink = getMapRowById(rows, backlinkId);

			if (!backlink) continue;

			connections.push({
				from: getPositionedPoint(backlink),
				kind: 'link',
				to: getPositionedPoint(row),
			});
		}
	}

	return connections;
}

// Links meet the subject at its first Point, which is where the build stores them
export function getConnections(
	rows: ReadonlyArray<MapSourceItem>,
	subjectId: string | undefined,
): Array<Connection> {
	if (!subjectId || !getMapRowById(rows, subjectId)) return [];

	const url = getMapRowUrl(subjectId);
	const points = rows
		.filter(({ properties }) => getMapRowUrl(properties.id) === url)
		.map((row) => getPositionedPoint(row))
		.sort((first, second) => first.id.localeCompare(second.id, undefined, { numeric: true }));
	const [main] = points;

	if (!main) return [];

	return R.uniqueBy(
		[...getPointConnections(points), ...getLinkConnections(rows, main)],
		({ from, to }) => getPairKey(from.id, to.id),
	);
}

export function getConnectionPoints(connections: ReadonlyArray<Connection>) {
	return R.uniqueBy(
		connections.flatMap(({ from, to }) => [from, to]),
		({ id }) => id,
	);
}

function getDrawnEnd(point: PositionedPoint, cluster: ClusterPosition | undefined) {
	if (cluster) return { coordinates: cluster.coordinates, key: getClusterKey(cluster.clusterId) };

	return { coordinates: point.coordinates, key: point.id };
}

export function getConnectionCollection(
	connections: ReadonlyArray<Connection>,
	clusters: ReadonlyMap<string, ClusterPosition>,
): ConnectionCollection {
	const features: ConnectionCollection['features'] = [];
	const drawnPairs = new Set<string>();

	for (const { from, kind, to } of connections) {
		const fromEnd = getDrawnEnd(from, clusters.get(from.id));
		const toEnd = getDrawnEnd(to, clusters.get(to.id));
		const pairKey = getPairKey(fromEnd.key, toEnd.key);

		if (fromEnd.key === toEnd.key || drawnPairs.has(pairKey)) continue;

		drawnPairs.add(pairKey);
		features.push({
			geometry: {
				coordinates: getArcCoordinates(fromEnd.coordinates, toEnd.coordinates),
				type: 'LineString',
			},
			properties: { kind },
			type: 'Feature',
		});
	}

	return { features, type: 'FeatureCollection' };
}
