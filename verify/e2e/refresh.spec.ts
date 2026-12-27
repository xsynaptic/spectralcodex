import type { Page } from '@playwright/test';

import { isDev, pageKindPaths, paths } from '#e2e/constants.ts';
import { expect, getSentEvents, navigateClientSide, stubUmami, test, visit } from '#e2e/test.ts';

async function markDocument(page: Page): Promise<void> {
	await page.evaluate(() => Object.assign(globalThis, { isMarkedDocument: true }));
}

function isSameDocument(page: Page): Promise<boolean> {
	return page.evaluate(() => 'isMarkedDocument' in globalThis);
}

async function deployChangedScript(page: Page, path: string, scriptName: string): Promise<void> {
	const scriptPattern = new RegExp(String.raw`(/_x/${scriptName}\.[^"]*\.)[\w-]{8}\.js`, 'g');
	const nextHash = 'NextHash';
	let deployedUrl = '';

	await page.route(`**/_x/${scriptName}.*.${nextHash}.js`, async (route) => {
		await route.fulfill({ response: await route.fetch({ url: deployedUrl }) });
	});
	await page.route(`**${path}`, async (route) => {
		const response = await route.fetch();
		const html = await response.text();
		const [scriptPath] = html.match(scriptPattern) ?? [];

		if (scriptPath === undefined) throw new Error(`${path} links no ${scriptName} script`);

		deployedUrl = new URL(scriptPath, route.request().url()).href;
		await route.fulfill({
			body: html.replaceAll(scriptPattern, (_match, stem: string) => `${stem}${nextHash}.js`),
			response,
		});
	});
}

test('a changed shared script loads the next page in full, and Back returns to the previous page', async ({
	page,
	site,
}) => {
	test.skip(isDev, 'the dev server does not hash its scripts');

	await deployChangedScript(page, site.postDetail, 'main-top-button');
	await stubUmami(page);
	await visit(page, paths.postsIndex);
	await page.waitForLoadState('load');
	await markDocument(page);

	const title = await page.title();

	await page.locator(`main a[href="${site.postDetail}"]`).first().click();
	await page.waitForURL(`**${site.postDetail}`);

	await expect
		.poll(() => getSentEvents(page, 'deploy-refresh'), 'the reload was not reported once')
		.toEqual([{ name: 'deploy-refresh' }]);
	expect(await isSameDocument(page), 'the router swapped in the new build').toBe(false);

	await page.goBack();

	await expect(page).toHaveURL(paths.postsIndex);
	await expect(page).toHaveTitle(title);
	expect(await getSentEvents(page, 'deploy-refresh')).toEqual([]);
});

test(
	'Back after a slow navigation became a full load restores the page with the loading bar hidden',
	{ tag: '@bfcache' },
	async ({ page, site }) => {
		test.skip(isDev, 'the dev server does not hash its scripts');

		const loadingBar = page.locator('progress-loading');
		const routerFetch = Promise.withResolvers<undefined>();

		await deployChangedScript(page, site.postDetail, 'main-top-button');
		await page.route(`**${site.postDetail}`, async (route) => {
			if (!route.request().isNavigationRequest()) await routerFetch.promise;

			await route.fallback();
		});
		await visit(page, paths.postsIndex);
		await page.waitForLoadState('load');
		await markDocument(page);

		const reloaded = page.waitForEvent('load');

		await page.locator(`main a[href="${site.postDetail}"]`).first().click();
		await expect(loadingBar).toHaveAttribute('data-active');
		routerFetch.resolve(undefined);
		await reloaded;
		await page.goBack({ waitUntil: 'commit' });

		await expect(page).toHaveURL(paths.postsIndex);
		await expect.poll(() => isSameDocument(page), 'the page was loaded again').toBe(true);
		await expect(loadingBar).toHaveCSS('opacity', '0');
	},
);

test('no two kinds of page link different scripts under one name, which would reload on every visit', async ({
	consoleGuard,
	page,
	site,
}) => {
	consoleGuard.allow(/404 \(Not Found\) \(http:\/\/[^/]+\/no-such-page\/\)/);
	await visit(page, paths.postsIndex);
	await page.waitForLoadState('load');
	await markDocument(page);

	for (const path of [site.postDetail, site.locationDetail, ...pageKindPaths]) {
		await navigateClientSide(page, path);
		await expect(page).toHaveURL(path);
		expect(await isSameDocument(page), `${path} reloaded the document`).toBe(true);
	}
});
