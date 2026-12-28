import { error } from '@sveltejs/kit';
import { explain } from '#lib/server/app.ts';
import { deckFor, toCard } from '#lib/server/cards.ts';
import type { PageServerLoad } from './$types';

export const prerender = false; // needs an account, so it is not in the GitHub Pages copy

export const load: PageServerLoad = async ({ locals }) => {
	try {
		return { cards: (await deckFor(locals)).slice(0, 20).map(toCard) };
	} catch (e) {
		const { status, message } = explain(e);
		error(status, message);
	}
};
