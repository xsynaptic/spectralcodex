// `getViteConfig` scripts run Vite in serve mode, where Astro reads the store from `.astro`
// Pointing the cache here is what makes `astro sync` and `astro build` write the file those scripts read
export const astroCacheDir = './.astro';

export const modeAttribute = 'data-mode';
export const modeChangedEventName = 'mode-changed';

export const hashShortLength = 12;

export const rasterRetryDelayMs = 30_000;

export const atlasDataLayersPath = '/dev/data-layers';
export const atlasRasterLayersPath = '/dev/raster-layers';
