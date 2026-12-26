import { fetchUrl } from '@xsynaptic/astro-scripts';

import type { UrlRow, UrlStatus } from '#check-links/types.ts';

import { UrlStatusEnum } from '#check-links/types.ts';

const userAgent = 'SpectralCodex-LinkChecker/1.0 (+https://spectralcodex.com)';
const timeoutMs = 30_000;

const requestHeaders: Record<string, string> = {
	Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
	'Accept-Encoding': 'gzip, deflate, br',
	'Accept-Language': 'en-US,en;q=0.9',
	'User-Agent': userAgent,
};

// 403 and 429 mean the page exists but the server refuses or throttles us
const blockedStatusCodes = new Set([403, 429]);

// Some sites answer a dead link by redirecting to an error page, which would otherwise count as a moved page
const errorPageRegex = /[/=](?:404|error\d*|(?:page-?)?not-?found)(?:\.\w+)?(?=[/?&#]|$)/i;

type CheckOutcome = Omit<CheckResult, 'urlId'>;

interface CheckResult {
	errorMessage: string | undefined;
	httpStatus: number | undefined;
	redirectUrl: string | undefined;
	status: UrlStatus;
	urlId: number;
}

// Redirects are handled manually so the real 301/302 status code survives
export async function checkUrl(row: UrlRow): Promise<CheckResult> {
	try {
		const response = await fetchStatus(row.url);

		// Status and headers are all we read; cancel the body so undici releases the connection
		void response.body?.cancel();

		return { urlId: row.id, ...getOutcome(response, row.url) };
	} catch (error) {
		return {
			errorMessage: error instanceof Error ? error.message : String(error),
			httpStatus: undefined,
			redirectUrl: undefined,
			status: UrlStatusEnum.Error,
			urlId: row.id,
		};
	}
}

async function fetchStatus(url: string): Promise<Response> {
	const response = await fetchMethod(url, 'HEAD');

	// Some servers answer HEAD with an error for pages that load fine, so only GET can confirm a failure
	if (response.status < 400 || response.status === 429) return response;

	void response.body?.cancel();

	return fetchMethod(url, 'GET');
}

function fetchMethod(url: string, method: string): Promise<Response> {
	return fetchUrl(url, {
		headers: requestHeaders,
		method,
		redirect: 'manual',
		retry: { limit: 1, retryOnTimeout: true },
		throwHttpErrors: false,
		timeout: timeoutMs,
	});
}

function getOutcome(response: Response, url: string): CheckOutcome {
	if (response.status >= 300 && response.status < 400) return getRedirectOutcome(response, url);

	const base = { httpStatus: response.status, redirectUrl: undefined } as const;

	if (response.ok) return { ...base, errorMessage: undefined, status: UrlStatusEnum.Healthy };

	if (blockedStatusCodes.has(response.status)) {
		return {
			...base,
			errorMessage: `HTTP ${String(response.status)}`,
			status: UrlStatusEnum.Blocked,
		};
	}

	if (response.status >= 400 && response.status < 500) {
		return { ...base, errorMessage: undefined, status: UrlStatusEnum.Missing };
	}

	return {
		...base,
		errorMessage: `HTTP ${String(response.status)}`,
		status: UrlStatusEnum.Error,
	};
}

function getRedirectOutcome(response: Response, url: string): CheckOutcome {
	const location = response.headers.get('location');
	const redirectUrl = location ? new URL(location, url).href : undefined;

	return {
		errorMessage: undefined,
		httpStatus: response.status,
		redirectUrl,
		status:
			redirectUrl && isErrorPage(redirectUrl) ? UrlStatusEnum.Missing : UrlStatusEnum.Redirect,
	};
}

function isErrorPage(url: string): boolean {
	const { pathname, search } = new URL(url);

	return errorPageRegex.test(`${pathname}${search}`);
}
