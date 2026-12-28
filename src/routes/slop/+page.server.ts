import { error } from '@sveltejs/kit';
import { TEACHINGS } from '#lib/catalog.ts';
import { parseFilter } from '#lib/select.ts';
import { slopOrNull } from '#lib/server/app.ts';
import { listSlop, summary } from '#lib/server/slop.ts';
import { STATIC } from '#lib/site.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const all = await slopOrNull();
	if (!all) error(502, 'The entries could not be loaded from GitHub. Try again in a minute.');
	const filter = STATIC ? parseFilter(new URLSearchParams()) : parseFilter(url.searchParams);
	return {
		...listSlop(all, filter),
		filter,
		// The read-only copy has no server to filter for it, so the page does it with this.
		everything: STATIC ? all.map(summary) : null,
		courses: [...TEACHINGS.values()].map(({ url, name }) => ({ url, name }))
	};
};
