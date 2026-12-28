import { DEGREES, TEACHINGS } from '#lib/catalog.ts';
import { verdict } from '#lib/rank.ts';
import { slopOrNull } from '#lib/server/app.ts';
import { countByCourse, listSlop } from '#lib/server/slop.ts';
import { STATIC } from '#lib/site.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const all = await slopOrNull();
	const counts = countByCourse(all ?? []);
	const wanted = (!STATIC && url.searchParams.get('degree')) || locals.prefs.degree;
	return {
		degrees: DEGREES.map(({ id, name, teachings }) => ({
			id,
			name,
			groups: [true, false]
				.map((mandatory) => ({
					mandatory,
					courses: teachings.filter((t) => t.mandatory === mandatory).map((t) => t.name)
				}))
				.filter((g) => g.courses.length)
		})),
		degree: (DEGREES.find((d) => d.id === wanted) ?? DEGREES[0]).id,
		courses: Object.fromEntries(
			[...TEACHINGS.values()].map((t) => [t.url, { name: t.name, slop: counts[t.url] ?? 0 }])
		),
		top:
			all &&
			listSlop(
				all.filter((s) => verdict(s.useful, s.unreadable) === 'useful'),
				{ limit: 6 }
			).items,
		waiting: all ? listSlop(all, { sort: 'waiting', limit: 3 }).items : []
	};
};
