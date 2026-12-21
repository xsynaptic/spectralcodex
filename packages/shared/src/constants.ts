// `getViteConfig` scripts run Vite in serve mode, where Astro reads the store from `.astro`
// Pointing the cache here is what makes `astro sync` and `astro build` write the file those scripts read
export const astroCacheDir = './.astro';

// Shared with the map package, which reads the site's mode too
export const modeAttribute = 'data-mode';
export const modeChangedEventName = 'mode-changed';

export const hashShortLength = 12;

export const rasterRetryDelayMs = 30_000;

export const coordinatesPrecision = { frontmatter: 8, published: 6 } as const;
