import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	// Consult https://svelte.dev/docs/kit/integrations
	// for more information about preprocessors
	preprocess: vitePreprocess(),

	kit: {
		// A static site, so it can be hosted on GitHub Pages or any web server.
		adapter: adapter(),
		// GitHub Pages serves the site under /<repo-name>; the deploy workflow sets BASE_PATH.
		paths: { base: process.env.BASE_PATH ?? '' }
	}
};

export default config;
