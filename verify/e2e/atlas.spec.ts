import {
	defaultMapMessages,
	mapActiveAttribute,
	mapControlClassName,
} from '@spectralcodex/react-map-component/constants';

import {
	atlasPath,
	enterAtlas,
	expectHistoryArrival,
	expectSameCanvas,
	expectScopeHeld,
	expectShellGone,
	getAtlas,
	getHeading,
	getPreviewLink,
	keepCanvas,
	openInPane,
	toggleScope,
	wideViewport,
} from '#e2e/atlas.ts';
import { paths } from '#e2e/constants.ts';
import { expectMapSettled, mapLoadTimeout } from '#e2e/map.ts';
import { expect, test, visit } from '#e2e/test.ts';
import { atlasFlagAttribute, atlasMapStylesheetSelector } from '#lib/atlas/atlas-constants.ts';
import { getTranslations } from '#lib/i18n/i18n-translations.ts';

const t = getTranslations();

test('the atlas loads from a direct visit', { tag: '@smoke' }, async ({ page }) => {
	await visit(page, atlasPath);

	await expect(getAtlas(page).metrics).toBeVisible({ timeout: mapLoadTimeout });
});

test.describe('on a wide viewport', () => {
	test.use({ viewport: wideViewport });

	test(
		'one map carries a reader through the split, the full-screen atlas and back out',
		{ tag: '@smoke' },
		async ({ page }) => {
			const { canvas, close, root, shell } = getAtlas(page);
			const atlasStylesheet = page.locator(`head ${atlasMapStylesheetSelector}`);

			await visit(page, paths.regionDetail);
			await expect(atlasStylesheet).toHaveCount(0);

			await enterAtlas(page);
			await expect(atlasStylesheet).toHaveCount(1);
			await expect(shell).toBeFocused();
			await keepCanvas(canvas);

			const paneTitle = await openInPane(page, getPreviewLink(page));

			await expectSameCanvas(canvas);
			await expect(atlasStylesheet).toHaveCount(1);

			await shell.getByRole('button', { name: t('atlas.expand.label') }).click();
			await page.waitForURL(`**${atlasPath}`);
			await expectSameCanvas(canvas);

			await close.click();
			await expectHistoryArrival(page, paneTitle);

			await expect(root).not.toHaveAttribute(atlasFlagAttribute);
			await expectShellGone(shell);
		},
	);

	test('the split survives a reload at the width the reader set', async ({ page }) => {
		const separator = page.getByRole('separator', { name: t('atlas.divider.label') });

		await visit(page, paths.regionDetail);
		await enterAtlas(page);

		const openedWidth = (await separator.getAttribute('aria-valuenow')) ?? '';

		await separator.press('ArrowLeft');
		await separator.press('ArrowLeft');
		await expect(separator).not.toHaveAttribute('aria-valuenow', openedWidth);

		const chosenWidth = (await separator.getAttribute('aria-valuenow')) ?? '';

		await page.reload({ waitUntil: 'domcontentloaded' });

		await expect(page.locator('html')).toHaveAttribute(atlasFlagAttribute);
		await expect(separator).toHaveAttribute('aria-valuenow', chosenWidth);
	});

	test('the divider leaves browser shortcuts and a cancelled drag without a new width', async ({
		page,
	}) => {
		const separator = page.getByRole('separator', { name: t('atlas.divider.label') });

		await visit(page, paths.regionDetail);
		await enterAtlas(page);

		const openedWidth = (await separator.getAttribute('aria-valuenow')) ?? '';
		const isShortcutLeftAlone = await separator.evaluate((element) =>
			element.dispatchEvent(
				new KeyboardEvent('keydown', {
					altKey: true,
					bubbles: true,
					cancelable: true,
					key: 'ArrowLeft',
				}),
			),
		);

		expect(isShortcutLeftAlone).toBe(true);

		await separator.evaluate((element) => {
			element.addEventListener('pointerdown', (event) => {
				if (event instanceof PointerEvent) element.dataset.pointerId = String(event.pointerId);
			});
		});
		await separator.hover();
		await page.mouse.down();

		const box = await separator.boundingBox();

		await page.mouse.move((box?.x ?? 0) - 100, 400);
		await expect(separator).toHaveAttribute('data-dragging');
		await separator.evaluate((element) => {
			element.dispatchEvent(
				new PointerEvent('pointercancel', { pointerId: Number(element.dataset.pointerId) }),
			);
		});
		await page.mouse.up();

		await expect(separator).not.toHaveAttribute('data-dragging');
		await expect(separator).toHaveAttribute('aria-valuenow', openedWidth);
	});

	test("another of the open Location's Points opens its own popup, with no link to the page it is on", async ({
		page,
	}) => {
		const { shell } = getAtlas(page);
		const topPoint = shell.locator('.maplibregl-marker').last();
		const popupTitle = shell.locator(`.maplibregl-popup .${mapControlClassName.popupTitle}`);

		await visit(page, paths.locationMultiPoint);
		await enterAtlas(page);
		await expectMapSettled(shell);

		await topPoint.click();

		await expect(popupTitle).toBeVisible();
		await expect(
			shell.locator(`.maplibregl-popup a.${mapControlClassName.popupHeading}`),
		).toHaveCount(0);
		expect(new URL(page.url()).pathname).toBe(paths.locationMultiPoint);
	});

	test('one overlay at a time: search closes a popup, and a press on the empty map closes the filter menu', async ({
		page,
	}) => {
		const { canvas, popup, searchInput, searchOpener, shell } = getAtlas(page);
		const topPoint = shell.locator('.maplibregl-marker').last();
		const filterButton = page.getByRole('button', {
			name: defaultMapMessages.filterMenuAriaLabel,
		});

		await visit(page, paths.locationMultiPoint);
		await enterAtlas(page);
		await expectMapSettled(shell);
		await topPoint.click();
		await expect(popup).toBeVisible();

		await searchOpener.click();

		await expect(searchInput).toBeFocused();
		await expect(popup).toHaveCount(0);

		await filterButton.click();
		await expect(filterButton).toHaveAttribute('aria-expanded', 'true');

		await canvas.click();

		await expect(filterButton).toHaveAttribute('aria-expanded', 'false');
		await expect(popup).toHaveCount(0);
		expect(new URL(page.url()).pathname).toBe(paths.locationMultiPoint);
	});

	test('a right click copies the coordinates of the spot', async ({ context, page }) => {
		const { canvas, shell } = getAtlas(page);
		const copyButton = shell.getByTitle(defaultMapMessages.copyCoordinatesLabel);

		await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		await visit(page, atlasPath);
		await expectMapSettled(shell);
		await canvas.click({ button: 'right' });

		const coordinates = (await copyButton.textContent()) ?? '';

		expect(coordinates).toMatch(/^-?\d+\.\d+, -?\d+\.\d+$/);

		await copyButton.click();

		await expect(copyButton).toHaveCount(0);
		expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(coordinates);
	});

	test('a filter the reader set holds as the pane moves to another page', async ({ page }) => {
		const { metrics, shell } = getAtlas(page);
		const filterButton = shell.locator(`.${mapControlClassName.filter}`);
		const topRating = shell.locator(`.${mapControlClassName.filterRating} button`).last();

		await visit(page, paths.regionDetail);

		const regionTitle = await getHeading(page);

		await enterAtlas(page);
		await expect(metrics).toBeVisible();

		const unfilteredMetrics = (await metrics.textContent()) ?? '';

		await filterButton.click();
		await topRating.click();
		await expect(topRating).toHaveAttribute('aria-pressed', 'true');
		await expect(metrics).not.toHaveText(unfilteredMetrics);

		const filteredMetrics = (await metrics.textContent()) ?? '';

		await page.keyboard.press('Escape');
		await openInPane(page, getPreviewLink(page));
		await page.goBack();
		await expectHistoryArrival(page, regionTitle);

		await expect(metrics).toHaveText(filteredMetrics);
		await filterButton.click();
		await expect(topRating).toHaveAttribute('aria-pressed', 'true');
	});
});

test.describe('a Scope on a wide viewport', () => {
	test.use({ viewport: wideViewport });

	test('a Post scopes the map, and a Location it links to keeps the Scope', async ({ page }) => {
		await visit(page, paths.postDetail);

		const title = await getHeading(page);

		await enterAtlas(page);

		const scopedMetrics = await expectScopeHeld(page, title);

		await openInPane(page, page.locator(`main a[href="${paths.postLocation}"]`).first());

		await expect(getAtlas(page).marker).toBeVisible();
		await expect(getAtlas(page).metrics).toHaveText(scopedMetrics);
		await expectScopeHeld(page, title);
		await toggleScope(page, scopedMetrics);
	});

	test('a reload keeps the Scope on a Location inside it, and a full load outside it clears it', async ({
		page,
	}) => {
		const { metrics, scopeName, shell } = getAtlas(page);

		await visit(page, paths.regionDetail);

		const title = await getHeading(page);

		await enterAtlas(page);

		const scopedMetrics = await expectScopeHeld(page, title);

		await openInPane(page, getPreviewLink(page));
		await page.reload({ waitUntil: 'domcontentloaded' });

		await expectScopeHeld(page, title);
		await expect(metrics).toHaveText(scopedMetrics);

		await visit(page, paths.locationOutsideScopes);
		await expectMapSettled(shell);

		await expect(metrics).not.toHaveText(scopedMetrics);
		await expect(scopeName).toHaveCount(0);
	});

	test('a Theme Scope turned off comes back from its name and from a later visit', async ({
		page,
	}) => {
		const { metrics, scopeBar, scopeName, scopeToggle } = getAtlas(page);

		await visit(page, paths.themeDetail);

		const title = await getHeading(page);

		await enterAtlas(page);

		const scopedMetrics = await expectScopeHeld(page, title);

		const paneTitle = await openInPane(page, getPreviewLink(page));

		await expectScopeHeld(page, title);

		await scopeToggle.click();
		await expect(scopeBar).not.toHaveAttribute(mapActiveAttribute);

		await scopeName.click();
		await page.waitForURL(`**${paths.themeDetail}`);
		await expect(scopeBar).toHaveAttribute(mapActiveAttribute);
		await expect(metrics).toHaveText(scopedMetrics);

		await scopeToggle.click();
		await expect(scopeBar).not.toHaveAttribute(mapActiveAttribute);

		await page.goBack();
		await expectHistoryArrival(page, paneTitle);
		await expect(scopeBar).not.toHaveAttribute(mapActiveAttribute);

		await page.goForward();
		await expectHistoryArrival(page, title);
		await expect(scopeBar).toHaveAttribute(mapActiveAttribute);
	});

	test('a Series scopes the map, and a Location in it keeps the Scope', async ({ page }) => {
		await visit(page, paths.seriesDetail);

		const title = await getHeading(page);

		await enterAtlas(page);

		const scopedMetrics = await expectScopeHeld(page, title);

		await openInPane(page, getPreviewLink(page));

		await expect(getAtlas(page).marker).toBeVisible();
		await expect(getAtlas(page).metrics).toHaveText(scopedMetrics);
		await expectScopeHeld(page, title);
		await toggleScope(page, scopedMetrics);
	});
});
