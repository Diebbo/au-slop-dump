import type { Kind, Sort } from '../kinds.ts';
import { wilson } from '../rank.ts';

/** One card, backed by a pull request. */
export type Slop = {
	id: number; // the pull request's number
	nodeId: string;
	url: string;
	author: string;
	byBot: boolean; // opened by this website for the author
	merged: boolean;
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
export type SlopSummary = Omit<Slop, 'body' | 'prompt' | 'nodeId'>;
export type VoteValue = -1 | 1;
export type Votes = Map<number, VoteValue>;

export const PAGE_SIZE = 25;

const newest = (a: Slop, b: Slop) => b.createdAt - a.createdAt || b.id - a.id;
const total = (s: Slop) => s.useful + s.unreadable;

const ORDER: Record<Sort, (a: Slop, b: Slop) => number> = {
	top: (a, b) =>
		wilson(b.useful, total(b)) - wilson(a.useful, total(a)) ||
		a.unreadable - b.unreadable ||
		newest(a, b),
	new: newest,
	unreadable: (a, b) =>
		wilson(b.unreadable, total(b)) - wilson(a.unreadable, total(a)) ||
		a.useful - b.useful ||
		newest(a, b)
};

const summary = ({ body, prompt, nodeId, ...rest }: Slop): SlopSummary => rest;

type Query = {
	course?: string | null;
	kind?: Kind | null;
	sort?: Sort;
	page?: number;
	limit?: number;
};

export function listSlop(
	all: Slop[],
	{ course, kind, sort = 'top', page = 1, limit = PAGE_SIZE }: Query = {}
) {
	const found = all
		.filter((s) => (!course || s.course === course) && (!kind || s.kind === kind))
		.sort(ORDER[sort]);
	const end = page * limit;
	return { items: found.slice(end - limit, end).map(summary), hasMore: found.length > end };
}

export function countByCourse(all: Slop[]): Record<string, number> {
	const counts: Record<string, number> = {};
	for (const { course } of all) counts[course] = (counts[course] ?? 0) + 1;
	return counts;
}

export const isAuthor = (s: Slop, login: string) => s.author.toLowerCase() === login.toLowerCase();

/** What this person still has to judge: courses they follow first, then whatever has fewest votes. */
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
				total(a.s) - total(b.s) ||
				a.shuffle - b.shuffle
		)
		.map(({ s }) => s);
}
