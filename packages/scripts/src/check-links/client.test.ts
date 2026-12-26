import { afterEach, describe, expect, test, vi } from 'vitest';

import type { UrlRow } from '#check-links/types.ts';

import { checkUrl } from '#check-links/client.ts';

function makeRow(url: string): UrlRow {
	return {
		check_count: 0,
		created_at: '',
		id: 1,
		last_http_status: null,
		redirect_url: null,
		status: 'pending',
		updated_at: '',
		url,
	};
}

function stubResponses(respond: (request: Request) => Response) {
	vi.stubGlobal('fetch', (request: Request) => Promise.resolve(respond(request)));
}

function stubRedirect(location: string) {
	stubResponses(() => new Response(undefined, { headers: { location }, status: 302 }));
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('checkUrl', () => {
	test.each([
		'/zh-tw/404',
		'/zh-tw/notfound?aspxerrorpath=/zh-tw/attractions/detail/196',
		'/pagenotfound.htm',
		'/Error.aspx?aspxerrorpath=/cht/theme.aspx',
		'/index.php?Action=notfound&msg=locked',
	])('counts a redirect to the error page %s as missing', async (location) => {
		stubRedirect(location);

		const result = await checkUrl(makeRow('https://example.com/detail?id=1'));

		expect(result).toMatchObject({ httpStatus: 302, status: 'missing' });
	});

	test.each(['/zh-tw/detail?id=404123', '/articles/error-correction', '/room/4040'])(
		'counts a redirect to the ordinary page %s as redirected',
		async (location) => {
			stubRedirect(location);

			const result = await checkUrl(makeRow('https://example.com/old'));

			expect(result.status).toBe('redirect');
		},
	);

	test('trusts GET when a server fails HEAD', async () => {
		stubResponses(
			(request) => new Response(undefined, { status: request.method === 'HEAD' ? 404 : 200 }),
		);

		const result = await checkUrl(makeRow('https://example.com/page'));

		expect(result.status).toBe('healthy');
	});
});
