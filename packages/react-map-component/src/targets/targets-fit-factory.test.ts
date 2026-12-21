import { describe, expect, test } from 'vitest';

import { getTargetBounds, isInView } from '#targets/targets-fit-factory.ts';

describe('getTargetBounds', () => {
	test('no positions yields no bounds', () => {
		expect(getTargetBounds([])).toBeUndefined();
	});

	test('several positions yield the box around all of them', () => {
		expect(
			getTargetBounds([
				[121.8, 24.6],
				[121, 25],
				[122, 24],
			]),
		).toEqual([
			[121, 24],
			[122, 25],
		]);
	});
});

describe('isInView', () => {
	const frame = { bottom: 300, left: 50, right: 750, top: 50 };
	const corner = { x: 50, y: 50 };
	const inside = { x: 400, y: 200 };
	const past = { x: 760, y: 200 };

	test('every point inside the frame, edges included, at a working zoom is in view', () => {
		expect(isInView([corner, inside], frame, 14)).toBe(true);
	});

	test('one point past an edge, no point, or too far out is not in view', () => {
		expect(isInView([inside, past], frame, 14)).toBe(false);
		expect(isInView([], frame, 14)).toBe(false);
		expect(isInView([inside], frame, 8)).toBe(false);
	});
});
