import type { Page } from '@playwright/test';

import {
	mapControlClassName,
	mapViewportStorageKeyPrefix,
} from '@spectralcodex/react-map-component/constants';

import { atlasPath, getAtlas, lowerSheet, phoneViewport } from '#e2e/atlas.ts';
import { paths } from '#e2e/constants.ts';
import { expectMapSettled, getPointCoordinates } from '#e2e/map.ts';
import { expect, test, visit } from '#e2e/test.ts';
import { atlasSheetAttribute, atlasSheetRest } from '#lib/atlas/atlas-constants.ts';

const pointZoom = 17;
const degreesPerPx = 360 / (512 * 2 ** pointZoom);

// High enough on the map that the open page's own Point is in view above the half line, so the map keeps this camera
const pointRisePx = 220;

const sheetClearancePx = 50;

const tappedPath = paths.locationNearSinglePoint;

async function saveCameraUnderPoint(page: Page) {
	const [longitude, latitude] = await getPointCoordinates(page, tappedPath);
	const latitudePerPx = degreesPerPx * Math.cos((latitude * Math.PI) / 180);

	await page.addInitScript(
		([key, camera]) => {
			sessionStorage.setItem(key, JSON.stringify({ ...camera, timestamp: Date.now() }));
		},
		[
			`${mapViewportStorageKeyPrefix}atlas`,
			{ latitude: latitude - pointRisePx * latitudePerPx, longitude, zoom: pointZoom },
		] as const,
	);
}

async function tapPoint(page: Page) {
	const { canvas, shell } = getAtlas(page);

	await expectMapSettled(shell);

	const box = await canvas.boundingBox();

	if (!box) throw new Error('The map has no box');

	const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 - pointRisePx };

	await page.mouse.move(point.x, point.y);
	await expect(canvas).toHaveCSS('cursor', 'pointer');
	await page.mouse.click(point.x, point.y);
}

async function expectPopupThenPage(page: Page, mapPath: string) {
	const { handle, marker, popup, root } = getAtlas(page);
	const link = popup.locator(`a.${mapControlClassName.popupHeading}`);

	await expect(link).toBeVisible();
	await expect(link).toHaveAttribute('href', tappedPath);
	expect(new URL(page.url()).pathname).toBe(mapPath);

	await link.click();
	await page.waitForURL(`**${tappedPath}`);

	await expect(root).toHaveAttribute(atlasSheetAttribute, atlasSheetRest.half);
	await expect(popup).toHaveCount(0);

	await expect(async () => {
		const markerBox = await marker.boundingBox();
		const handleBox = await handle.boundingBox();
		const pointY = (markerBox?.y ?? 0) + (markerBox?.height ?? 0) / 2;

		expect(pointY).toBeGreaterThan(0);
		expect(pointY).toBeLessThan((handleBox?.y ?? 0) - sheetClearancePx);
	}).toPass();
}

test.describe('a tap on a Point with only the map showing', { tag: '@engines' }, () => {
	test.use({ viewport: phoneViewport });

	test('over a lowered sheet opens a popup, whose link opens the page with its Point above the sheet', async ({
		page,
	}) => {
		const { root } = getAtlas(page);

		await saveCameraUnderPoint(page);
		await visit(page, `${paths.locationSinglePoint}?atlas`);
		await lowerSheet(page);
		await tapPoint(page);

		await expect(root).toHaveAttribute(atlasSheetAttribute, atlasSheetRest.lowered);
		await expectPopupThenPage(page, paths.locationSinglePoint);
	});

	test('on the atlas page opens a popup, whose link opens the page with its Point above the sheet', async ({
		browserName,
		page,
	}) => {
		test.fail(
			browserName === 'webkit',
			'WebKit returns the Sheet inset as an unresolved calc() during the swap from /atlas, so the map reads it as 0',
		);

		await saveCameraUnderPoint(page);
		await visit(page, atlasPath);
		await tapPoint(page);

		await expectPopupThenPage(page, atlasPath);
	});
});
