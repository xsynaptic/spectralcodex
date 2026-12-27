import { paths } from '#e2e/constants.ts';
import { expect, test, visit } from '#e2e/test.ts';
import { getTranslations } from '#lib/i18n/i18n-translations.ts';

const t = getTranslations();

const regionAncestorTitle = 'Taiwan';
const regionTitle = 'Tainan';

test('a group reveals on hover, two levels deep', async ({ page }) => {
	await visit(page, '/');

	const nav = page.getByRole('navigation', { name: t('site.navigation.header.label') });

	await nav.getByRole('link', { name: t('collection.regions.labelPlural') }).hover();

	const ancestorLink = nav.getByRole('link', { exact: true, name: regionAncestorTitle });

	await expect(ancestorLink).toBeVisible();
	await ancestorLink.hover();

	const regionLink = nav.getByRole('link', {
		name: new RegExp(String.raw`^${regionTitle} \(`),
	});

	await expect(regionLink).toBeVisible();
	await expect(regionLink).toHaveAttribute('href', paths.regionDetail);
});

test('the keyboard opens a group and Escape hands focus back to its trigger', async ({ page }) => {
	await visit(page, '/');

	const nav = page.getByRole('navigation', { name: t('site.navigation.header.label') });
	const trigger = nav.getByRole('link', { name: t('collection.regions.labelPlural') });

	// The element sets `aria-expanded` only once it is listening for keys
	await expect(trigger).toHaveAttribute('aria-expanded', 'false');

	await trigger.focus();
	await page.keyboard.press('ArrowDown');

	const group = nav.locator(`[id="${(await trigger.getAttribute('aria-controls')) ?? ''}"]`);

	await expect(trigger).toHaveAttribute('aria-expanded', 'true');
	await expect(group.getByRole('link').first()).toBeFocused();

	await page.keyboard.press('Escape');

	await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	await expect(trigger).toBeFocused();
	await expect(group).toBeHidden();
});

test('a browser shortcut on a focused trigger is left to the browser', async ({ page }) => {
	await visit(page, '/');

	const nav = page.getByRole('navigation', { name: t('site.navigation.header.label') });
	const trigger = nav.getByRole('link', { name: t('collection.regions.labelPlural') });

	await expect(trigger).toHaveAttribute('aria-expanded', 'false');

	const unclaimed = await trigger.evaluate((element) =>
		['altKey', 'ctrlKey', 'metaKey'].map((modifier) =>
			element.dispatchEvent(
				new KeyboardEvent('keydown', {
					bubbles: true,
					cancelable: true,
					key: 'ArrowLeft',
					[modifier]: true,
				}),
			),
		),
	);

	expect(unclaimed).toEqual([true, true, true]);
});

test('a passing cursor leaves the group holding keyboard focus open', async ({ page }) => {
	await visit(page, '/');

	const nav = page.getByRole('navigation', { name: t('site.navigation.header.label') });
	const regions = nav.getByRole('link', { name: t('collection.regions.labelPlural') });
	const themes = nav.getByRole('link', { name: t('collection.themes.labelPlural') });

	await expect(regions).toHaveAttribute('aria-expanded', 'false');

	await regions.focus();
	await page.keyboard.press('ArrowDown');

	const focusedItem = nav.locator(':focus');

	await expect(regions).toHaveAttribute('aria-expanded', 'true');

	await themes.hover();

	await expect(regions).toHaveAttribute('aria-expanded', 'true');
	await expect(themes).toHaveAttribute('aria-expanded', 'false');
	await expect(focusedItem).toBeVisible();
});

test('the current page is the only one marked', async ({ page }) => {
	await visit(page, paths.regionDetailAncestor);

	const nav = page.getByRole('navigation', { name: t('site.navigation.header.label') });
	const regionsLink = nav.getByRole('link', { name: t('collection.regions.labelPlural') });

	await expect(regionsLink).toHaveClass(/anchor-active/);
	await expect(regionsLink).not.toHaveAttribute('aria-current');

	await regionsLink.hover();

	const ancestorLink = nav.getByRole('link', { exact: true, name: regionAncestorTitle });

	await expect(ancestorLink).toHaveClass(/anchor-active/);
	await expect(ancestorLink).toHaveAttribute('aria-current', 'page');
});

test(
	'a header link navigates client-side and the chrome survives the swap',
	{ tag: '@smoke' },
	async ({ page }) => {
		await visit(page, paths.postsIndex);

		// A window property is lost when the document is replaced, whereas counting `load` events races the URL check on a slow host
		await page.evaluate(() => Object.assign(window, { survivesSwap: true }));

		await page
			.getByRole('navigation', { name: t('site.navigation.header.label') })
			.getByRole('link', { exact: true, name: t('collection.locations.labelPlural') })
			.click();

		await expect(page).toHaveURL(paths.locationsIndex);
		expect(
			await page.evaluate(() => 'survivesSwap' in window),
			'the swap reloaded the document',
		).toBe(true);

		await page.getByRole('button', { name: t('site.search.toggle.label') }).click();
		await expect(page.locator('pagefind-input input')).toBeVisible();
	},
);
