import type { RasterArea, RasterLayerDefinition } from '@spectralcodex/shared/schemas';
import type { AstroIntegration, AstroIntegrationLogger } from 'astro';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { getCachePaths } from '@spectralcodex/shared/paths';
import { RasterLayersSchema } from '@spectralcodex/shared/schemas';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as R from 'remeda';

import {
	findCenterTiles,
	findTiles,
	getLayersInView,
} from '#dev/raster-layers/raster-layers-lookup.ts';
import { createTileStore } from '#dev/raster-layers/raster-layers-store.ts';
import { atlasRasterLayersPath } from '#lib/atlas/atlas-constants.ts';

interface RouteContext {
	definitions: Array<RasterLayerDefinition>;
	store: ReturnType<typeof createTileStore>;
}

function getClosedSignal(response: ServerResponse) {
	const closed = new AbortController();

	response.on('close', () => {
		closed.abort();
	});

	return closed.signal;
}

function sendJson(response: ServerResponse, body: unknown) {
	response.setHeader('Content-Type', 'application/json');
	response.end(JSON.stringify(body));
}

function sendStatus(response: ServerResponse, status: number) {
	response.statusCode = status;
	response.end();
}

async function readDefinitions(layersPath: string) {
	const filePaths = await Array.fromAsync(fs.glob(path.join(layersPath, '*.json')));
	const definitions: Array<RasterLayerDefinition> = [];

	for (const filePath of filePaths) {
		definitions.push(...RasterLayersSchema.parse(JSON.parse(await fs.readFile(filePath, 'utf8'))));
	}

	return definitions;
}

function serveView(
	response: ServerResponse,
	searchParams: URLSearchParams,
	definitions: Array<RasterLayerDefinition>,
) {
	const bounds = (searchParams.get('bounds') ?? '').split(',').map(Number);

	if (bounds.length !== 4 || !bounds.every(Number.isFinite)) {
		sendStatus(response, 400);
		return;
	}

	const year = searchParams.has('year') ? Number(searchParams.get('year')) : undefined;

	sendJson(response, getLayersInView(definitions, bounds as RasterArea['bounds'], year));
}

async function serveCenter(
	response: ServerResponse,
	{ pathname, searchParams }: URL,
	{ definitions, store }: RouteContext,
) {
	const center = findCenterTiles(definitions, pathname, searchParams);

	if (!center) {
		sendStatus(response, 400);
		return;
	}

	const editions = await store.findEditionsAt(
		center.tiles,
		center.pixel,
		getClosedSignal(response),
	);

	if (!editions) {
		sendStatus(response, 503);
		return;
	}

	sendJson(
		response,
		editions.map((edition) => R.pick(edition, ['id', 'note', 'year'])),
	);
}

async function serveTile(
	response: ServerResponse,
	{ pathname, searchParams }: URL,
	{ definitions, store }: RouteContext,
) {
	const tiles = findTiles(definitions, pathname, searchParams.get('top') ?? '');

	if (!tiles) {
		sendStatus(response, 404);
		return;
	}

	const bytes = await store.getTile(tiles, getClosedSignal(response));

	if (!bytes) {
		sendStatus(response, 503);
		return;
	}

	// MapLibre answers a 404 by asking for the parent tile, so a blank is a 204
	if (bytes.length === 0) {
		sendStatus(response, 204);
		return;
	}

	response.end(bytes);
}

function createRequestHandler(context: RouteContext, logger: AstroIntegrationLogger) {
	return async function serveRasterLayers(request: IncomingMessage, response: ServerResponse) {
		const url = new URL(request.url ?? '/', 'http://localhost');
		const { pathname, searchParams } = url;

		response.setHeader('Cache-Control', 'no-cache');

		if (pathname === '/') {
			serveView(response, searchParams, context.definitions);
			return;
		}

		try {
			if (pathname.endsWith('/center')) await serveCenter(response, url, context);
			else await serveTile(response, url, context);
		} catch (error) {
			logger.error(`${pathname}: ${error instanceof Error ? error.message : String(error)}`);
			sendStatus(response, 500);
		}
	};
}

export default function devRasterLayers({ cachePath }: { cachePath: string }): AstroIntegration {
	const { rasterLayersPath, rasterTilesPath } = getCachePaths(path.resolve(cachePath));

	return {
		hooks: {
			'astro:server:setup': async ({ logger, server }) => {
				const serveRasterLayers = createRequestHandler(
					{
						definitions: await readDefinitions(rasterLayersPath),
						store: createTileStore({
							onFailure: (message) => {
								logger.warn(message);
							},
							tilesPath: rasterTilesPath,
						}),
					},
					logger,
				);

				server.middlewares.use(atlasRasterLayersPath, (request, response) => {
					void serveRasterLayers(request, response);
				});
			},
		},
		name: 'dev-raster-layers',
	};
}
