import type { Page } from '@playwright/test';
import type { MapDirectoryColumns } from '@spectralcodex/map-codec';

import { decodeMapDirectory } from '@spectralcodex/map-codec';
import {
	defaultMapMessages,
	mapPopupEasePaddingPx,
	mapViewportStorageKeyPrefix,
} from '@spectralcodex/react-map-component/constants';

import { paths } from '#e2e/constants.ts';
import { expectMapSettled } from '#e2e/map.ts';
import { expect, test, visit } from '#e2e/test.ts';
import { readWitnessPath } from '#e2e/witness.ts';

const witnessFile = 'verify/models/map-popup/witness.tla';

const pointZoom = 18;
const degreesPerPx = 360 / (512 * 2 ** pointZoom);

const easedOffsetPx = mapPopupEasePaddingPx / 2;

interface ScreenPoint {
	x: number;
	y: number;
}

function getIsland(page: Page) {
	return page.locator('astro-island[client="visible"][component-export="ReactMapComponent"]');
}

function getCanvas(page: Page) {
	return getIsland(page).locator('canvas.maplibregl-canvas');
}

function readObserved(page: Page) {
	return getIsland(page)
		.locator('.maplibregl-popup')
		.evaluateAll((popups) => {
			const [popup] = popups;

			if (!popup) return { popup: 'none' };

			return { popup: popup.classList.contains('map-popup-hidden') ? 'hidden' : 'shown' };
		});
}

async function getPlaceCoordinates(page: Page) {
	const response = await page.request.get('/api/map/map-directory.json');
	const rows = decodeMapDirectory((await response.json()) as MapDirectoryColumns);
	const row = rows.find(({ properties }) => properties.url === paths.locationSinglePoint);

	if (!row) throw new Error(`No Point for ${paths.locationSinglePoint} in the Map Directory`);

	return row.geometry.coordinates;
}

async function saveCameraOverPlace(page: Page) {
	const [longitude, latitude] = await getPlaceCoordinates(page);
	const mapId = paths.regionDetail.replaceAll(/^\/|\/$/g, '');

	await page.addInitScript(
		([key, camera]) => {
			sessionStorage.setItem(key, JSON.stringify({ ...camera, timestamp: Date.now() }));
		},
		[
			`${mapViewportStorageKeyPrefix}${mapId}`,
			{ latitude, longitude: longitude + easedOffsetPx * degreesPerPx, zoom: pointZoom },
		] as const,
	);
}

async function getPlace(page: Page): Promise<ScreenPoint> {
	const canvas = getCanvas(page);

	await canvas.scrollIntoViewIfNeeded();
	await expectMapSettled(getIsland(page));

	const box = await canvas.boundingBox();

	if (!box) throw new Error('The map has no box');

	const place = { x: box.x + box.width / 2 - easedOffsetPx, y: box.y + box.height / 2 };

	await page.mouse.move(place.x, place.y);
	await expect(canvas).toHaveCSS('cursor', 'pointer');

	return place;
}

// Two picks in one task with no press between them, as a keyboard pick would arrive; a press on the map stops the ease itself
function pickTwiceInOneTask(canvas: HTMLCanvasElement, { x, y }: ScreenPoint) {
	for (let pick = 0; pick < 2; pick += 1) {
		canvas.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
	}
}

async function pickAPlace(page: Page) {
	const { x, y } = await getPlace(page);

	await page.mouse.click(x, y);
}

async function openRegionMap(page: Page) {
	await saveCameraOverPlace(page);
	await visit(page, paths.regionDetail);
	await getIsland(page).scrollIntoViewIfNeeded();
	await expectMapSettled(getIsland(page));
}

const acts: Array<{ act: (page: Page) => Promise<unknown>; step: string }> = [
	{ act: openRegionMap, step: 'Init' },
	{ act: pickAPlace, step: 'YouPickAPlace' },
	{
		act: (page) =>
			getIsland(page).getByRole('button', { name: defaultMapMessages.popupCloseAriaLabel }).click(),
		step: 'YouClearTheSelection',
	},
	{ act: pickAPlace, step: 'YouPickAPlace' },
];

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
	test.describe(`the map popup model with reduced motion ${reducedMotion}`, () => {
		test.use({ reducedMotion });

		test('the witness path replays in the browser with the same observables', async ({ page }) => {
			const witnessPath = readWitnessPath(witnessFile);

			expect(witnessPath.map(({ step }) => step)).toEqual(acts.map(({ step }) => step));

			for (const [index, { act, step }] of acts.entries()) {
				await act(page);
				await expect
					.poll(() => readObserved(page), { message: step })
					.toEqual(witnessPath[index]?.seen);
			}
		});

		test('a second pick while the first one eases, with no press on the map, still ends with its popup shown', async ({
			page,
		}) => {
			await openRegionMap(page);

			const place = await getPlace(page);

			await getCanvas(page).evaluate(pickTwiceInOneTask, place);

			await expect.poll(() => readObserved(page)).toEqual({ popup: 'shown' });
		});
	});
}
