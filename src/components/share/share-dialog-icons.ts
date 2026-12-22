import type { ShareKitIcons } from '@xsynaptic/share-kit';

import { phosphorIcons, phosphorIconViewBox } from '@spectralcodex/shared/icons';

import type { ShareDialogDestination } from '#components/share/share-dialog-destinations.ts';

// Loaded on first open, so brand paths stay out of the page script
const instagram = { d: phosphorIcons['instagram-logo-fill'], viewBox: phosphorIconViewBox };

export const shareDialogIcons = {
	any: { d: phosphorIcons['link-fill'], viewBox: phosphorIconViewBox },
	// Phosphor has no Bluesky logo, so it takes the generic butterfly
	bluesky: { d: phosphorIcons['butterfly-fill'], viewBox: phosphorIconViewBox },
	close: { d: phosphorIcons['x-fill'], viewBox: phosphorIconViewBox },
	facebook: { d: phosphorIcons['facebook-logo-fill'], viewBox: phosphorIconViewBox },
	instagram: instagram,
	'instagram-story': instagram,
	mastodon: { d: phosphorIcons['mastodon-logo-fill'], viewBox: phosphorIconViewBox },
	reddit: { d: phosphorIcons['reddit-logo-fill'], viewBox: phosphorIconViewBox },
	threads: { d: phosphorIcons['threads-logo-fill'], viewBox: phosphorIconViewBox },
	x: { d: phosphorIcons['x-logo-fill'], viewBox: phosphorIconViewBox },
} as const satisfies ShareKitIcons<ShareDialogDestination>;
