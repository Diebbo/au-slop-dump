import { courseName, degreeCourses } from '../catalog.ts';
import { hub } from './app.ts';
import { renderMarkdown } from './markdown.ts';
import { getDeck, type Slop } from './slop.ts';

export async function deckFor({ user, sorting, prefs }: App.Locals): Promise<Slop[]> {
	if (!user) return [];
	const [all, votes] = await Promise.all([hub.all(), hub.votesOf(user)]);
	return getDeck(all, {
		login: user.login,
		votes,
		skips: sorting.skips,
		courses: degreeCourses(prefs.degree)
	});
}

/** Deck entries ready for display. Vote counts are left out so they cannot sway the voter. */
export const toCard = (s: Slop) => ({
	id: s.id,
	title: s.title,
	kind: s.kind,
	model: s.model,
	prompt: s.prompt,
	course: courseName(s.course),
	html: renderMarkdown(s.body)
});
export type Card = ReturnType<typeof toCard>;
