import type { Page } from '@playwright/test';

import { getAtlas, phoneViewport } from '#e2e/atlas.ts';
import { paths } from '#e2e/constants.ts';
import { expect, test, visit } from '#e2e/test.ts';
import { readWitnessPath } from '#e2e/witness.ts';
import {
	atlasFlagAttribute,
	atlasPaneSelector,
	atlasSheetAttribute,
	atlasSheetGrabbingAttribute,
	atlasSheetRest,
	atlasSheetRestStorageKey,
} from '#lib/atlas/atlas-constants.ts';

const witnessFile = 'verify/models/sheet-motion/witness.tla';

const dragPx = 300;

// Sideways, the screen loses its half rest, so a sheet at half resets
const phoneSidewaysViewport = { height: 390, width: 844 };

function readObserved(page: Page) {
	return page.evaluate(
		({ flagAttribute, grabbingAttribute, half, paneSelector, restKey, sheetAttribute }) => {
			const root = document.documentElement;
			const pane = document.querySelector<HTMLElement>(paneSelector);

			return {
				atlas: root.hasAttribute(flagAttribute),
				grabbing: pane?.hasAttribute(grabbingAttribute) ?? false,
				sheet: root.getAttribute(sheetAttribute) ?? '',
				stored: localStorage.getItem(restKey) ?? half,
				translated: (pane?.style.translate ?? '') !== '',
			};
		},
		{
			flagAttribute: atlasFlagAttribute,
			grabbingAttribute: atlasSheetGrabbingAttribute,
			half: atlasSheetRest.half,
			paneSelector: atlasPaneSelector,
			restKey: atlasSheetRestStorageKey,
			sheetAttribute: atlasSheetAttribute,
		},
	);
}

async function getHandleCenter(page: Page) {
	const box = await getAtlas(page).handle.boundingBox();

	if (!box) throw new Error('The sheet handle has no box');

	return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function pressHandle(page: Page) {
	const { x, y } = await getHandleCenter(page);

	await page.mouse.move(x, y);
	await page.mouse.down();
}

// Upward, so the release lands raised
async function dragHandle(page: Page) {
	const { x, y } = await getHandleCenter(page);

	await page.mouse.move(x, y - dragPx, { steps: 8 });
}

const acts: Array<{ act: (page: Page) => Promise<unknown>; step: string }> = [
	{ act: (page) => visit(page, `${paths.regionDetail}?atlas`), step: 'Init' },
	{ act: pressHandle, step: 'YouPressTheHandle' },
	{ act: dragHandle, step: 'YouDragTheHandle' },
	{ act: (page) => page.mouse.up(), step: 'YouLetGo' },
	{ act: (page) => getAtlas(page).handle.press('ArrowDown'), step: 'YouPressAKey' },
	{ act: (page) => getAtlas(page).handle.press('ArrowDown'), step: 'YouPressAKey' },
	{ act: (page) => getAtlas(page).close.click(), step: 'YouPressClose' },
];

test.describe('the sheet motion model on a phone viewport', () => {
	test.use({ viewport: phoneViewport });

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

	test('a reset in the middle of a press leaves the drag dead: no offset, no grab, nothing stored', async ({
		page,
	}) => {
		const settled = { atlas: true, grabbing: false, sheet: '', stored: 'half', translated: false };

		await visit(page, `${paths.regionDetail}?atlas`);
		await expect.poll(() => readObserved(page)).toMatchObject({ sheet: 'half' });

		await pressHandle(page);
		await expect.poll(() => readObserved(page)).toMatchObject({ grabbing: true });

		await page.setViewportSize(phoneSidewaysViewport);
		await expect.poll(() => readObserved(page)).toEqual(settled);

		await dragHandle(page);
		expect(await readObserved(page)).toEqual(settled);

		await page.mouse.up();
		await expect.poll(() => readObserved(page)).toEqual(settled);
	});
});
