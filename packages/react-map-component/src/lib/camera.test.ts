import { describe, expect, test } from 'vitest';

import { getCameraZoom, getEaseDuration } from '#lib/camera.ts';

describe('getCameraZoom', () => {
	test('a zoom that already shows everything is kept', () => {
		expect(getCameraZoom(13, 16)).toBe(13);
	});

	test('a zoom too close to show everything pulls back to the fit', () => {
		expect(getCameraZoom(16, 13.5)).toBe(13.5);
		expect(getCameraZoom(11, 10)).toBe(10);
	});

	test('a far-out zoom pulls in, never past the fit', () => {
		expect(getCameraZoom(8, 19)).toBe(14);
		expect(getCameraZoom(8, 10)).toBe(10);
	});

	test('a single point, which fits at any zoom, stops at the maximum', () => {
		expect(getCameraZoom(19, 22)).toBe(17);
	});
});

describe('getEaseDuration', () => {
	test('a move takes longer the farther it zooms in or out or pans, up to a cap', () => {
		expect(getEaseDuration(-3, 0)).toBe(getEaseDuration(3, 0));
		expect(getEaseDuration(3, 0)).toBeGreaterThan(getEaseDuration(0, 0));
		expect(getEaseDuration(1, 2)).toBeGreaterThan(getEaseDuration(0, 2));
		expect(getEaseDuration(0, 40)).toBe(getEaseDuration(8, 0));
	});
});
