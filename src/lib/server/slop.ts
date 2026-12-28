import type { Kind } from '../kinds.ts';
import { VOTES_TO_RANK } from '../rank.ts';
import { select } from '../select.ts';

/** One card, backed by a pull request. */
export type Slop = {
	id: number; // the pull request's number
	nodeId: string;
	url: string;
	author: string;
	byBot: boolean; // opened by this website for the author
	merged: boolean;
	draft: boolean;
	own: { useful: number; unreadable: number }; // the author's reactions, already left out below
	course: string;
	kind: Kind;
	title: string;
	prompt: string;
	model: string;
	body: string;
	sourceUrl: string | null;
	createdAt: number;
	useful: number;
	unreadable: number;
};
export type SlopSummary = Omit<Slop, 'body' | 'prompt' | 'nodeId' | 'own' | 'draft'> & {
	asked: string;
	ranked: boolean;
};
export type VoteValue = -1 | 1;
export type Votes = Map<number, VoteValue>;

const total = (s: Slop) => s.useful + s.unreadable;

/** Merged cards were accepted by a maintainer, so they do not have to wait. */
export const isRanked = (s: Slop) => s.merged || total(s) >= VOTES_TO_RANK;

export const summary = (s: Slop): SlopSummary => {
	const { body, prompt, nodeId, own, draft, ...rest } = s;
	const asked = prompt.replace(/\s+/g, ' ');
	return { ...rest, asked: asked.slice(0, 180), ranked: isRanked(s) };
};

export const listSlop = (all: Slop[], query?: Parameters<typeof select>[1]) =>
	select(all.map(summary), query);

export function countByCourse(all: Slop[]): Record<string, number> {
	const counts: Record<string, number> = {};
	for (const { course } of all) counts[course] = (counts[course] ?? 0) + 1;
	return counts;
}

export const isAuthor = (s: Slop, login: string) => s.author.toLowerCase() === login.toLowerCase();

/**
 * What this person still has to judge: courses they follow first, then cards still waiting to
 * be ranked, the ones closest to it in front, then whatever has fewest votes.
 */
export function getDeck(
	all: Slop[],
	{
		login,
		votes,
		skips = {},
		courses = []
	}: { login: string; votes: Votes; skips?: Record<string, number>; courses?: string[] }
): Slop[] {
	return all
		.filter((s) => !isAuthor(s, login) && !votes.has(s.id) && !(s.id in skips))
		.map((s) => ({ s, followed: courses.includes(s.course), shuffle: Math.random() }))
		.sort(
			(a, b) =>
				Number(b.followed) - Number(a.followed) ||
				Number(isRanked(a.s)) - Number(isRanked(b.s)) ||
				(isRanked(a.s) ? total(a.s) - total(b.s) : total(b.s) - total(a.s)) ||
				a.shuffle - b.shuffle
		)
		.map(({ s }) => s);
}
