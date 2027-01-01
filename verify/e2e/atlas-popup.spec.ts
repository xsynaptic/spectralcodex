import type { Page } from '@playwright/test';

import {
	defaultMapMessages,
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

async function saveCameraUnderPoint(page: Page, risePx = pointRisePx) {
	const [longitude, latitude] = await getPointCoordinates(page, tappedPath);
	const latitudePerPx = degreesPerPx * Math.cos((latitude * Math.PI) / 180);

	await page.addInitScript(
		([key, camera]) => {
			sessionStorage.setItem(key, JSON.stringify({ ...camera, timestamp: Date.now() }));
		},
		[
			`${mapViewportStorageKeyPrefix}atlas`,
			{ latitude: latitude - risePx * latitudePerPx, longitude, zoom: pointZoom },
		] as const,
	);
}

async function tapPoint(page: Page, risePx = pointRisePx) {
	const { canvas, shell } = getAtlas(page);

	await expectMapSettled(shell);

	const box = await canvas.boundingBox();

	if (!box) throw new Error('The map has no box');

	const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 - risePx };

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
		page,
	}) => {
		await saveCameraUnderPoint(page);
		await visit(page, atlasPath);
		await tapPoint(page);

		await expectPopupThenPage(page, atlasPath);
	});
});

test.describe('a wide popup over a lowered sheet', () => {
	for (const { name, risePx, viewport } of [
		{ name: 'a sideways phone', risePx: 90, viewport: { height: 390, width: 844 } },
		{ name: 'a portrait tablet', risePx: 200, viewport: { height: 800, width: 680 } },
	]) {
		test(`on ${name} keeps its close button in reach`, async ({ page }) => {
			const { handle, popup, root } = getAtlas(page);

			await page.setViewportSize(viewport);
			await saveCameraUnderPoint(page, risePx);
			await visit(page, `${paths.locationSinglePoint}?atlas`);
			await handle.click();
			await expect(root).toHaveAttribute(atlasSheetAttribute, atlasSheetRest.lowered);
			await tapPoint(page, risePx);

			await expect(popup.locator(`a.${mapControlClassName.popupHeading}`)).toBeVisible();

			const closeButton = popup.getByRole('button', {
				name: defaultMapMessages.popupCloseAriaLabel,
			});

			await expect(closeButton).toBeInViewport({ ratio: 1 });
			await closeButton.click();
			await expect(popup).toHaveCount(0);
		});
	}
});
