import { TEACHINGS } from './catalog.ts';
import { isKind, isSort, type Kind, type Sort } from './kinds.ts';
import { wilson } from './rank.ts';

/** What sorting and filtering need to know about an entry. */
type Item = {
	id: number;
	course: string;
	kind: Kind;
	createdAt: number;
	useful: number;
	unreadable: number;
	ranked: boolean;
};

export const PAGE_SIZE = 24;

const newest = (a: Item, b: Item) => b.createdAt - a.createdAt || b.id - a.id;
const total = (s: Item) => s.useful + s.unreadable;

const ORDER: Record<Sort, (a: Item, b: Item) => number> = {
	top: (a, b) =>
		wilson(b.useful, total(b)) - wilson(a.useful, total(a)) ||
		a.unreadable - b.unreadable ||
		newest(a, b),
	new: newest,
	unreadable: (a, b) =>
		wilson(b.unreadable, total(b)) - wilson(a.unreadable, total(a)) ||
		a.useful - b.useful ||
		newest(a, b),
	waiting: (a, b) => total(b) - total(a) || newest(b, a) // closest to being ranked first
};

export type Filter = { course: string | null; kind: Kind | null; sort: Sort; page: number };
type Query = Partial<Filter> & { limit?: number };

export function parseFilter(q: Pick<URLSearchParams, 'get'>): Filter {
	const [course, kind, sort] = [q.get('course'), q.get('kind'), q.get('sort')];
	return {
		course: course && TEACHINGS.has(course) ? course : null,
		kind: isKind(kind) ? kind : null,
		sort: isSort(sort) ? sort : 'top',
		page: Math.min(10_000, Math.max(1, Math.trunc(Number(q.get('page'))) || 1))
	};
}

export function select<T extends Item>(
	all: T[],
	{ course, kind, sort = 'top', page = 1, limit = PAGE_SIZE }: Query = {}
) {
	const found = all
		.filter((s) => s.ranked === (sort !== 'waiting'))
		.filter((s) => (!course || s.course === course) && (!kind || s.kind === kind))
		.sort(ORDER[sort]);
	const end = page * limit;
	return { items: found.slice(end - limit, end), hasMore: found.length > end };
}
