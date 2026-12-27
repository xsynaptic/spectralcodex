import { paths } from '#e2e/constants.ts';
import { expect, test, visit } from '#e2e/test.ts';
import { getTranslations } from '#lib/i18n/i18n-translations.ts';

const t = getTranslations();

test('a second press during the slide moves on one more image', async ({ page }) => {
	await visit(page, paths.chronologyYear);

	const carousel = page
		.locator('image-carousel')
		.filter({ has: page.locator('.carousel-container > :nth-child(3)') })
		.first();
	const status = carousel.locator('[aria-live]');

	await expect(status).toBeAttached();
	await carousel.hover();
	await carousel.getByRole('button', { name: t('carousel.nav.next') }).dblclick({ delay: 40 });

	await expect(status).toHaveText(/^3 /);
});
