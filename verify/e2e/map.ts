import type { Locator, Page } from '@playwright/test';
import type { MapDirectoryColumns } from '@spectralcodex/map-codec';

import { decodeMapDirectory } from '@spectralcodex/map-codec';
import { mapSettledAttribute } from '@spectralcodex/react-map-component/constants';

import { isDev } from '#e2e/constants.ts';
import { expect } from '#e2e/test.ts';

export const mapLoadTimeout = isDev ? 20_000 : 10_000;

// A pulse ring shows before MapLibre draws its Point, so a click or hover on a Point waits on this
export async function expectMapSettled(scope: Locator) {
	await expect(scope.locator(`[${mapSettledAttribute}]`)).toBeAttached({
		timeout: mapLoadTimeout,
	});
}

export async function getPointCoordinates(page: Page, path: string) {
	const response = await page.request.get('/api/map/map-directory.json');
	const rows = decodeMapDirectory((await response.json()) as MapDirectoryColumns);
	const row = rows.find(({ properties }) => properties.url === path);

	if (!row) throw new Error(`No Point for ${path} in the Map Directory`);

	return row.geometry.coordinates;
}
