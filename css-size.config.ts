import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

import { cssTarget } from './config/css-target.ts';

export default defineConfig({
	build: {
		cssTarget,
		outDir: 'node_modules/.cache/css-size',
		rolldownOptions: {
			input: 'src/styles/main.css',
			output: { assetFileNames: '[name][extname]' },
		},
		target: 'esnext',
	},
	logLevel: 'error',
	plugins: [tailwindcss()],
	publicDir: false,
});
