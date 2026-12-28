import { deckFor, toCard } from '#lib/server/cards.ts';
import { saveSorting } from '#lib/server/cookies.ts';
import { aarhusTime, isDue } from '#lib/server/sorting.ts';
import type { RequestHandler } from './$types';

/** Hands out today's cards once, when this person's moment has come. Otherwise an empty list. */
export const POST: RequestHandler = async ({ locals, cookies, url }) => {
	const { user, sorting } = locals;
	if (!user || !isDue(user.id, sorting)) return Response.json([]);
	const deck = await deckFor(locals).catch(() => []);
	// Nothing to sort does not use up the day: something may be posted later.
	if (deck.length === 0) return Response.json([]);
	saveSorting(cookies, url, { ...sorting, last: aarhusTime(new Date()).day });
	return Response.json(deck.slice(0, 5).map(toCard));
};
