import {
	defaultMapMessages,
	mapActiveAttribute,
	mapControlClassName,
} from '@spectralcodex/react-map-component/constants';

import {
	expectScopeHeld,
	getAtlas,
	getHeading,
	getSlugQuery,
	lowerSheet,
	phoneViewport,
	searchFor,
	wideViewport,
} from '#e2e/atlas.ts';
import { paths } from '#e2e/constants.ts';
import { expectMapSettled } from '#e2e/map.ts';
import { expect, test, visit } from '#e2e/test.ts';
import { atlasSheetAttribute, atlasSheetRest } from '#lib/atlas/atlas-constants.ts';

const seaCoordinates = '24.159796, 120.114078';
const seaCoordinatesFromFrontmatter = '[120.114078, 24.159796]';

test.describe('search on a wide viewport', () => {
	test.use({ viewport: wideViewport });

	test('a Location found by name opens in the pane, and focus returns to the prompt', async ({
		page,
	}) => {
		const { searchInput, searchOpener } = getAtlas(page);

		await visit(page, `${paths.locationSinglePoint}?atlas`);
		await searchFor(page, getSlugQuery(paths.postLocation));
		await searchInput.press('Enter');

		await page.waitForURL(`**${paths.postLocation}`);
		await expect(searchInput).toBeHidden();
		await expect(searchOpener).toBeFocused();
	});

	test('the arrow keys and the pointer move through the rows, and Escape closes onto the opener', async ({
		page,
	}) => {
		const { searchInput, searchOpener, searchOptions } = getAtlas(page);

		await visit(page, `${paths.locationSinglePoint}?atlas`);
		await searchFor(page, 'temple');
		await expect(searchOptions.first()).toHaveAttribute('aria-selected', 'true');

		await searchInput.press('ArrowDown');
		await expect(searchOptions.nth(1)).toHaveAttribute('aria-selected', 'true');
		await expect(searchInput).toHaveAttribute(
			'aria-activedescendant',
			(await searchOptions.nth(1).getAttribute('id')) ?? '',
		);

		await searchInput.press('ArrowUp');
		await searchInput.press('ArrowUp');
		await expect(searchOptions.first()).toHaveAttribute('aria-selected', 'true');

		await searchOptions.nth(2).hover();
		await expect(searchOptions.nth(2)).toHaveAttribute('aria-selected', 'true');

		await searchInput.press('Escape');
		await expect(searchInput).toBeHidden();
		await expect(searchOpener).toBeFocused();
		expect(new URL(page.url()).pathname).toBe(paths.locationSinglePoint);
	});

	test('a Theme picked in search scopes the map, and picking it again turns the Scope back on', async ({
		page,
	}) => {
		const { metrics, scopeBar, scopeToggle, searchInput, searchOpener, searchOptions } =
			getAtlas(page);

		await visit(page, paths.themeDetail);

		const title = await getHeading(page);

		await visit(page, `${paths.locationSinglePoint}?atlas`);
		await searchFor(page, title);
		await expect(searchOptions.first()).toContainText(title);
		await searchOptions.first().click();

		await page.waitForURL(`**${paths.themeDetail}`);

		const scopedMetrics = await expectScopeHeld(page, title);

		await expect(searchOpener).toBeFocused();

		await scopeToggle.click();
		await expect(scopeBar).not.toHaveAttribute(mapActiveAttribute);

		await searchFor(page, title);
		await searchInput.press('Enter');

		await expect(scopeBar).toHaveAttribute(mapActiveAttribute);
		await expect(metrics).toHaveText(scopedMetrics);
		expect(new URL(page.url()).pathname).toBe(paths.themeDetail);
	});

	test('coordinates copied from the map lead back to their place', async ({ context, page }) => {
		const { canvas, searchInput, searchOpener, searchOptions, shell } = getAtlas(page);
		const copyButton = shell.getByTitle(defaultMapMessages.copyCoordinatesLabel);

		await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		await visit(page, `${paths.locationSinglePoint}?atlas`);
		await expectMapSettled(shell);
		await canvas.click({ button: 'right', position: { x: 200, y: 300 } });

		const coordinates = (await copyButton.textContent()) ?? '';

		await copyButton.click();
		await expect(copyButton).toHaveCount(0);
		await searchOpener.click();
		await searchInput.press('ControlOrMeta+V');
		await expect(searchOptions).toHaveCount(1);
		await expect(searchOptions).toContainText(`${defaultMapMessages.searchGoTo} ${coordinates}`);
		await searchInput.press('Enter');

		await expect(shell.locator(`.${mapControlClassName.pin}`)).toBeVisible();
		await expect(searchOpener).toBeFocused();
		expect(new URL(page.url()).pathname).toBe(paths.locationSinglePoint);
	});

	test('a Pin outside the Scope leaves it on, and stays until a click on the map', async ({
		page,
	}) => {
		const { canvas, scopeBar, searchInput, searchOptions, shell } = getAtlas(page);
		const filterButton = page.getByRole('button', {
			name: defaultMapMessages.filterMenuAriaLabel,
		});
		const pin = shell.locator(`.${mapControlClassName.pin}`);

		await visit(page, `${paths.regionDetail}?atlas`);
		await expectScopeHeld(page, await getHeading(page));
		await expectMapSettled(shell);
		await searchFor(page, seaCoordinatesFromFrontmatter);
		await expect(searchOptions).toContainText(seaCoordinates);
		await searchInput.press('Enter');

		await expect(pin).toBeVisible();
		await expect(scopeBar).toHaveAttribute(mapActiveAttribute);
		await expectMapSettled(shell);

		await filterButton.click();
		await expect(filterButton).toHaveAttribute('aria-expanded', 'true');
		await expect(pin).toBeVisible();

		await canvas.click();
		await expect(pin).toHaveCount(0);
		await expect(scopeBar).toHaveAttribute(mapActiveAttribute);
		expect(new URL(page.url()).pathname).toBe(paths.regionDetail);
	});

	test('a press outside closes search where focus is, and search and the filter menu take turns', async ({
		page,
	}) => {
		const { searchInput, searchOpener, title } = getAtlas(page);
		const filterButton = page.getByRole('button', {
			name: defaultMapMessages.filterMenuAriaLabel,
		});

		await visit(page, `${paths.locationSinglePoint}?atlas`);
		await searchFor(page, 'temple');
		await title.click();

		await expect(searchInput).toBeHidden();
		await expect(searchOpener).not.toBeFocused();

		await searchFor(page, 'temple');
		await filterButton.click();

		await expect(searchInput).toBeHidden();
		await expect(filterButton).toHaveAttribute('aria-expanded', 'true');

		await searchOpener.click();

		await expect(searchInput).toBeFocused();
		await expect(filterButton).toHaveAttribute('aria-expanded', 'false');
	});
});

test.describe('search on a phone viewport', { tag: '@engines' }, () => {
	test.use({ viewport: phoneViewport });

	test('a search pick from a lowered sheet opens its page at half, where the filter menu stays on the map within reach', async ({
		page,
	}) => {
		const { marker, root, searchInput, shell } = getAtlas(page);
		const filterButton = shell.locator(`.${mapControlClassName.filter}`);

		await visit(page, `${paths.locationSinglePoint}?atlas`);
		await lowerSheet(page);
		await searchFor(page, getSlugQuery(paths.postLocation));
		await searchInput.press('Enter');

		await page.waitForURL(`**${paths.postLocation}`);
		await expect(root).toHaveAttribute(atlasSheetAttribute, atlasSheetRest.half);

		await filterButton.click();
		await expect(marker).toBeVisible();
		await expect(filterButton).toHaveAttribute('aria-expanded', 'true');

		const menu = page.locator(`[id="${(await filterButton.getAttribute('aria-controls')) ?? ''}"]`);
		const lastChoice = menu.getByRole('listitem').last().getByRole('button').last();

		await expect(menu).toBeInViewport();

		await lastChoice.click();
		await expect(lastChoice).toHaveAttribute('aria-pressed', 'true');
	});
});
