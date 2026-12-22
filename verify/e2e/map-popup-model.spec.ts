import type { Locator, Page } from '@playwright/test';

import { defaultMapMessages } from '@spectralcodex/react-map-component/constants';

import { paths } from '#e2e/constants.ts';
import { expectMapSettled } from '#e2e/map.ts';
import { expect, test, visit } from '#e2e/test.ts';
import { readWitnessPath } from '#e2e/witness.ts';

const witnessFile = 'verify/models/map-popup/witness.tla';

const searchStepPx = 12;
const searchRings = 16;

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

function* getSquareRing(ring: number) {
	for (let offset = -ring; offset < ring; offset += 1) {
		yield [offset, -ring] as const;
		yield [ring, offset] as const;
		yield [-offset, ring] as const;
		yield [-ring, -offset] as const;
	}
}

async function isOverPoint(canvas: Locator) {
	try {
		await expect(canvas).toHaveCSS('cursor', 'pointer', { timeout: 100 });

		return true;
	} catch {
		return false;
	}
}

// A region's Points are drawn on the canvas, so the hover cursor is the only way to find one
async function findPoint(page: Page) {
	const canvas = getCanvas(page);
	const box = await canvas.boundingBox();

	if (!box) throw new Error('The map has no box');

	const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

	for (let ring = 1; ring <= searchRings; ring += 1) {
		for (const [column, row] of getSquareRing(ring)) {
			const point = { x: center.x + column * searchStepPx, y: center.y + row * searchStepPx };

			await page.mouse.move(point.x, point.y);

			if (await isOverPoint(canvas)) return point;
		}
	}

	throw new Error('No Point near the middle of the map');
}

// Two picks in one task with no press between them, as a keyboard pick would arrive; a press on the map stops the ease itself
function pickTwiceInOneTask(canvas: HTMLCanvasElement, { x, y }: { x: number; y: number }) {
	for (let pick = 0; pick < 2; pick += 1) {
		canvas.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
	}
}

async function pickAPlace(page: Page) {
	const { x, y } = await findPoint(page);

	await page.mouse.click(x, y);
}

async function openRegionMap(page: Page) {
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

			const point = await findPoint(page);

			await getCanvas(page).evaluate(pickTwiceInOneTask, point);

			await expect.poll(() => readObserved(page)).toEqual({ popup: 'shown' });
		});
	});
}
