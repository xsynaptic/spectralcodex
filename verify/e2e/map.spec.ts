import type { Page } from '@playwright/test';

import {
	defaultMapMessages,
	mapControlClassName,
	mapViewportStorageKeyPrefix,
} from '@spectralcodex/react-map-component/constants';

import { paths } from '#e2e/constants.ts';
import { expectMapSettled, mapLoadTimeout } from '#e2e/map.ts';
import { expect, navigateClientSide, test, visit } from '#e2e/test.ts';

const threeHoursMs = 3 * 60 * 60 * 1000;

function getInlineMap(page: Page) {
	const island = page.locator(
		'astro-island[client="visible"][component-export="ReactMapComponent"]',
	);

	return {
		filterActive: island.getByRole('button', {
			exact: true,
			name: defaultMapMessages.filterMenuActiveAriaLabel,
		}),
		filterInactive: island.getByRole('button', {
			exact: true,
			name: defaultMapMessages.filterMenuAriaLabel,
		}),
		island,
		ratingThree: island.getByRole('button', {
			name: `${defaultMapMessages.ratingFilterAriaLabel} 3`,
		}),
	};
}

async function settleInlineMap(page: Page) {
	const { island } = getInlineMap(page);

	await island.scrollIntoViewIfNeeded();
	await expectMapSettled(island);
}

function readSavedCamera(page: Page) {
	return page.evaluate((prefix) => {
		const key = Object.keys(sessionStorage).find((name) => name.startsWith(prefix)) ?? '';

		return {
			key,
			saved: JSON.parse(sessionStorage.getItem(key) ?? '{}') as {
				timestamp: number;
				zoom: number;
			},
		};
	}, mapViewportStorageKeyPrefix);
}

async function hoverOwnPoint(page: Page, path: string) {
	await visit(page, path);

	const island = page.locator(
		'astro-island[client="visible"][component-export="ReactMapComponent"]',
	);
	const canvas = island.locator('canvas.maplibregl-canvas');
	const ownPoint = island.locator('.maplibregl-marker').first();

	await island.scrollIntoViewIfNeeded();
	await expectMapSettled(island);
	await ownPoint.hover();

	await expect(canvas).toHaveCSS('cursor', 'pointer');

	return { canvas, island, ownPoint };
}

test('one of the Points of a Location opens its own popup', async ({ page }) => {
	const { island, ownPoint } = await hoverOwnPoint(page, paths.locationMultiPoint);

	await ownPoint.click();

	const popupTitle = island.locator(`.maplibregl-popup .${mapControlClassName.popupTitle}`);

	await expect(popupTitle).toBeVisible();
	await expect(
		island.locator(`.maplibregl-popup a.${mapControlClassName.popupHeading}`),
	).toHaveCount(0);
});

test('a Location map downloads the directory once', { tag: '@smoke' }, async ({ page, site }) => {
	const directoryRequests: Array<string> = [];

	page.on('request', (request) => {
		if (request.url().includes('/api/map/map-directory.json'))
			directoryRequests.push(request.url());
	});

	await visit(page, site.locationDetail);

	const island = page.locator(
		'astro-island[client="visible"][component-export="ReactMapComponent"]',
	);

	await island.scrollIntoViewIfNeeded();
	await expect(island.locator('.maplibregl-marker').first()).toBeVisible({
		timeout: mapLoadTimeout,
	});
	expect(directoryRequests, 'one directory download').toHaveLength(1);
});

test('a Point the pointer leaves straight off the map lets go of its hover', async ({ page }) => {
	const { canvas } = await hoverOwnPoint(page, paths.locationSinglePoint);

	await page.locator('h1').hover();

	await expect(canvas).not.toHaveCSS('cursor', 'pointer');
});

test('a Map Filter survives a reload, and clearing it survives leaving the page', async ({
	page,
}) => {
	const { filterActive, filterInactive, ratingThree } = getInlineMap(page);

	await visit(page, paths.regionDetail);
	await settleInlineMap(page);
	await filterInactive.click();
	await ratingThree.click();
	await expect(filterActive).toBeVisible();

	await page.reload({ waitUntil: 'domcontentloaded' });
	await settleInlineMap(page);
	await filterActive.click();
	await expect(ratingThree).toHaveAttribute('aria-pressed', 'true');

	await ratingThree.click();
	await expect(filterInactive).toBeVisible();

	await navigateClientSide(page, paths.locationsIndex);
	await page.goBack();
	await settleInlineMap(page);
	await expect(filterInactive).toBeVisible();
});

test('a reload keeps the camera long after it last moved', async ({ page }) => {
	const { island } = getInlineMap(page);

	await visit(page, paths.locationSinglePoint);
	await settleInlineMap(page);

	const opened = await readSavedCamera(page);

	await island.locator('.maplibregl-ctrl-zoom-in').click();
	await expect
		.poll(async () => {
			const camera = await readSavedCamera(page);

			return camera.saved.zoom;
		})
		.toBeGreaterThan(opened.saved.zoom);

	const { key, saved } = await readSavedCamera(page);

	await page.evaluate(
		([name, value]) => {
			sessionStorage.setItem(name, value);
		},
		[key, JSON.stringify({ ...saved, timestamp: saved.timestamp - threeHoursMs })] as const,
	);
	await page.reload({ waitUntil: 'domcontentloaded' });
	await settleInlineMap(page);

	const reloaded = await readSavedCamera(page);

	expect(reloaded.saved.timestamp).toBeGreaterThan(saved.timestamp);
	expect(reloaded.saved.zoom).toBeCloseTo(saved.zoom);
});

test('a Region map draws its Division from the versioned mask', async ({ page }) => {
	const maskResponse = page.waitForResponse((response) =>
		response.url().includes('/api/map/divisions/tainan.json?v='),
	);

	await visit(page, paths.regionDetail);

	const island = page.locator(
		'astro-island[client="visible"][component-export="ReactMapComponent"]',
	);

	await island.scrollIntoViewIfNeeded();

	const response = await maskResponse;

	expect(response.ok()).toBe(true);
	expect(((await response.json()) as { type: string }).type).toMatch(/^(Multi)?Polygon$/);
});
