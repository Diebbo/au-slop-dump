import { DEGREES, TEACHINGS } from '#lib/catalog.ts';
import { slopOrNull } from '#lib/server/app.ts';
import { countByCourse, listSlop } from '#lib/server/slop.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const all = await slopOrNull();
	const counts = countByCourse(all ?? []);
	const degrees = DEGREES.map((d) => ({
		id: d.id,
		name: d.name,
		icon: d.icon,
		courses: d.teachings.map((t) => ({
			url: t.name,
			name: TEACHINGS.get(t.name)?.name ?? t.name,
			mandatory: t.mandatory,
			slop: counts[t.name] ?? 0
		}))
	}));
	// The degree chosen in settings comes first and starts open.
	degrees.sort(
		(a, b) => Number(b.id === locals.prefs.degree) - Number(a.id === locals.prefs.degree)
	);
	return { degrees, top: all && listSlop(all, { limit: 6 }).items };
};
