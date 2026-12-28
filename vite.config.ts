import node from '@sveltejs/adapter-node';
import pages from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
import slop from './plugin/config.json' with { type: 'json' };

// `vite build --mode pages` makes the read-only copy for GitHub Pages, see src/lib/site.ts.

export default defineConfig(({ mode }) => {
	const isPages = mode === 'pages';
	const base = isPages ? (`/${slop.repo.split('/')[1]}` as const) : '';
	return {
		plugins: [
			sveltekit({
				adapter: isPages ? pages({ pages: 'build-pages', fallback: '404.html' }) : node(),
				paths: { base, relative: !isPages },
				prerender: { handleUnseenRoutes: 'ignore' }, // there may be no material yet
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
		test: { include: ['tests/**/*.test.ts'] },
		define: { __STATIC__: isPages, __BASE__: JSON.stringify(base) }
	};
});
