import { deckFor } from '#lib/server/cards.ts';
import { STATIC } from '#lib/site.ts';
import type { LayoutServerLoad } from './$types';

export const prerender = STATIC;
export const trailingSlash = STATIC ? 'always' : 'never';

export const load: LayoutServerLoad = ({ locals }) => ({
	user: locals.user && { login: locals.user.login, avatarUrl: locals.user.avatarUrl },
	daily: locals.sorting.daily,
	prefs: locals.prefs,
	// Streamed, so that no page waits for GitHub just to show a number in the menu.
	pending: STATIC
		? 0
		: deckFor(locals).then(
				(deck) => deck.length,
				() => 0
			)
});
