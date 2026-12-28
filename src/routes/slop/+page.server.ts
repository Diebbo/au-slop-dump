import { error } from '@sveltejs/kit';
import { TEACHINGS } from '#lib/catalog.ts';
import { isKind, isSort } from '#lib/kinds.ts';
import { slopOrNull } from '#lib/server/app.ts';
import { listSlop, PAGE_SIZE } from '#lib/server/slop.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const all = await slopOrNull();
	if (!all) error(502, 'The entries could not be loaded from GitHub. Try again in a minute.');
	const q = url.searchParams;
	const course = TEACHINGS.has(q.get('course') ?? '') ? q.get('course') : null;
	const kind = isKind(q.get('kind')) ? (q.get('kind') as never) : null;
	const sortParam = q.get('sort');
	const sort = isSort(sortParam) ? sortParam : 'top';
	const page = Math.min(10_000, Math.max(1, Math.trunc(Number(q.get('page'))) || 1));
	return {
		...listSlop(all, { course, kind, sort, page }),
		pageSize: PAGE_SIZE,
		filter: { course, kind: kind as string | null, sort, page },
		courses: [...TEACHINGS.values()].map(({ url, name }) => ({ url, name }))
	};
};
