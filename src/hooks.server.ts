import type { Handle } from '@sveltejs/kit/hooks';
import { sessionSecret } from '#lib/server/app.ts';
import { SESSION_COOKIE, unseal } from '#lib/server/session.ts';
import { parseSorting, SORTING_COOKIE } from '#lib/server/sorting.ts';
import { PREFS_COOKIE, parsePrefs } from '#lib/prefs.ts';

export const handle: Handle = async ({ event, resolve }) => {
	const session = event.cookies.get(SESSION_COOKIE);
	event.locals.user = session && sessionSecret ? unseal(session, sessionSecret) : null;
	event.locals.prefs = parsePrefs(event.cookies.get(PREFS_COOKIE));
	event.locals.sorting = parseSorting(event.cookies.get(SORTING_COOKIE));

	const response = await resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%theme%', event.locals.prefs.theme)
	});
	if (!response.headers.has('x-content-type-options')) {
		response.headers.set('x-content-type-options', 'nosniff');
	}
	response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	return response;
};
