import type { PhosphorIconName } from '@spectralcodex/shared/icons';

import { phosphorIconViewBox } from '@spectralcodex/shared/icons';

export const phosphorSiteIconNames = [
	'arrow-up-bold',
	'caret-down-bold',
	'caret-left-bold',
	'caret-right-bold',
	'check-bold',
	'check-circle-bold',
	'copy-bold',
	'eye-bold',
	'eye-slash-bold',
	'info-bold',
	'magnifying-glass-bold',
	'moon-bold',
	'share-network-fill',
	'sun-bold',
	'warning-circle-bold',
	'x-circle-bold',
] as const satisfies ReadonlyArray<PhosphorIconName>;

export const feedIconViewBox = '0 0 24 24';

export type IconName = 'feed' | (typeof phosphorSiteIconNames)[number];

export function getIconId(name: IconName) {
	return `icon:${name}`;
}

export function getIconViewBox(name: IconName) {
	return name === 'feed' ? feedIconViewBox : phosphorIconViewBox;
}
