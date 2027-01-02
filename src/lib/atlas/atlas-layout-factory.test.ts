import { describe, expect, test } from 'vitest';

import { getAtlasLayout, getAtlasOpenAction } from '#lib/atlas/atlas-layout-factory.ts';

const pathname = '/some-location/';

// `LayoutOf` in verify/models/atlas assumes this table
describe('getAtlasLayout', () => {
	test.each([
		{ expected: 'map', hasFlag: true, page: 'map', paneLayout: 'split' },
		{ expected: 'map', hasFlag: true, page: 'map', paneLayout: 'sheet' },
		{ expected: 'split', hasFlag: true, page: 'pane', paneLayout: 'split' },
		{ expected: 'sheet', hasFlag: true, page: 'pane', paneLayout: 'sheet' },
		{ expected: 'regular', hasFlag: true, page: undefined, paneLayout: 'split' },
		{ expected: 'regular', hasFlag: false, page: 'pane', paneLayout: 'split' },
		{ expected: 'regular', hasFlag: false, page: 'map', paneLayout: 'sheet' },
	] as const)(
		'page $page with the Atlas on ($hasFlag) and room for a $paneLayout is $expected',
		({ expected, ...state }) => {
			expect(getAtlasLayout(state)).toBe(expected);
		},
	);
});

describe('getAtlasOpenAction', () => {
	test('the page already open scrolls a half Sheet to where it starts', () => {
		expect(
			getAtlasOpenAction({ pathname, screen: { layout: 'sheet', rest: 'half' }, url: pathname }),
		).toEqual({ type: 'start' });
	});

	test('the page already open scrolls to its top with the Pane in view', () => {
		for (const screen of [{ layout: 'split' }, { layout: 'sheet', rest: 'raised' }] as const) {
			expect(getAtlasOpenAction({ pathname, screen, url: pathname })).toEqual({ type: 'top' });
		}
	});
});
