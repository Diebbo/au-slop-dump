import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [
		sveltekit({
			adapter: adapter(),
			// Second line of defence: user-submitted markdown is already rendered with raw HTML escaped.
			csp: {
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					'style-src': ['self', 'unsafe-inline'], // KaTeX positions glyphs with inline styles
					'img-src': ['self', 'data:', 'https://avatars.githubusercontent.com', 'https://*.github.io'],
					'font-src': ['self', 'data:'],
					'frame-src': ['self', 'https://*.github.io'],
					'object-src': ['none'],
					'base-uri': ['none'],
					'form-action': ['self'],
					'frame-ancestors': ['self']
				}
			}
		})
	],
	server: { fs: { allow: ['plugin'] } }, // card format shared with the Claude Code plugin
	test: { include: ['tests/**/*.test.ts'] }
});
