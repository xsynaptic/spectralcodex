import { describe, expect, test } from 'vitest';

import { mapPopupEasePaddingPx } from '#lib/constants.ts';
import { getPopupLayout } from '#lib/popup-layout-factory.ts';

describe('getPopupLayout', () => {
	test('the popup drops under the Point below 640px and never takes more than four fifths of the map', () => {
		expect(getPopupLayout(640).isNarrow).toBe(false);
		expect(getPopupLayout(639).isNarrow).toBe(true);
		expect(getPopupLayout(333).maxWidthPx).toBe(266);
	});

	test('a wide popup beside a centered Point stays inside the narrowest wide map', () => {
		const containerWidth = 640;
		const popupOffset = 16;
		const pointX = (containerWidth - mapPopupEasePaddingPx) / 2;

		expect(pointX + popupOffset + getPopupLayout(containerWidth).maxWidthPx).toBeLessThanOrEqual(
			containerWidth,
		);
	});
});
