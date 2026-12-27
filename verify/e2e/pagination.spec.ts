import { paths } from '#e2e/constants.ts';
import { expect, test, visit } from '#e2e/test.ts';
import { getTranslations } from '#lib/i18n/i18n-translations.ts';
import { formatStringTemplate } from '#lib/utils/text.ts';

const t = getTranslations();

function getPageOptionLabel(pageNumber: number): string {
	return formatStringTemplate(t('site.pagination.pageNumber.label'), { page: pageNumber });
}

test('a change without pointer intent waits for Go', async ({ page }) => {
	await visit(page, paths.locationsIndexPage2);

	const select = page.getByRole('combobox', { name: t('site.pagination.select.label') });
	const goButton = page.getByRole('button', { name: t('site.pagination.select.submit') });

	await expect(select).toBeVisible();
	await select.selectOption({ label: getPageOptionLabel(1) });

	await expect(page).toHaveURL(paths.locationsIndexPage2);

	await goButton.click();
	await expect(page).toHaveURL(paths.locationsIndex);
});

test('a pointer-driven year pick on the Chronology index navigates to that year', async ({
	page,
}) => {
	await visit(page, paths.chronologyIndex);

	const select = page.getByRole('combobox', { name: t('chronology.yearly.select.label') });

	await select.click();
	await select.selectOption({ value: paths.chronologyYear });

	await expect(page).toHaveURL(paths.chronologyYear);
});

test('a pick on a Term page lands on its list, below the intro', async ({ consoleGuard, page }) => {
	// React logs this in dev when any navigation leaves the page before its map hydrates
	consoleGuard.allow(/This root received an early update/);

	await visit(page, paths.themeDetail);

	const select = page.getByRole('combobox', { name: t('site.pagination.select.label') });

	await select.click();
	await select.selectOption({ label: getPageOptionLabel(2) });
	await expect(select.locator('option[selected]')).toHaveText(getPageOptionLabel(2));

	const target = page.locator('[data-pagination-target]');

	await expect
		.poll(() => target.evaluate((element) => Math.round(element.getBoundingClientRect().top)))
		.toBe(16);
});
