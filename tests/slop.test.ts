import { expect, test } from 'vitest';
import { verdict, wilson } from '../src/lib/rank.ts';
import { safeNext, seal, unseal } from '../src/lib/server/session.ts';
import { getDeck, listSlop, type Slop } from '../src/lib/server/slop.ts';
import { aarhusTime, isDue, parseSorting, promptMinute } from '../src/lib/server/sorting.ts';

let n = 0;
const slop = (over: Partial<Slop> = {}): Slop => ({
	id: ++n,
	nodeId: '',
	url: '',
	author: 'someone',
	byBot: false,
	merged: false,
	draft: false,
	own: { useful: 0, unreadable: 0 },
	course: 'cryptology',
	kind: 'notes',
	title: 'T',
	prompt: 'P',
	model: 'M',
	body: 'B',
	sourceUrl: null,
	createdAt: n,
	useful: 0,
	unreadable: 0,
	...over
});

test('a well-tested entry outranks a single lucky vote', () => {
	const lucky = slop({ useful: 3 });
	const solid = slop({ useful: 45, unreadable: 5 });
	const bad = slop({ useful: 1, unreadable: 9 });
	const kept = slop({ merged: true }); // accepted by a maintainer before anyone voted
	const all = [lucky, solid, bad, kept, slop({ useful: 2 })];
	expect(listSlop(all).items.map((s) => s.id)).toEqual([solid, lucky, bad, kept].map((s) => s.id));
	expect(listSlop(all, { sort: 'unreadable' }).items[0].id).toBe(bad.id);
	expect(listSlop(all, { sort: 'new' }).items[0].id).toBe(kept.id);
	expect(wilson(0, 0)).toBe(0);
});

test('verdicts need three votes', () => {
	expect([verdict(2, 0), verdict(3, 0), verdict(0, 3), verdict(2, 2)]).toEqual([
		'unsorted',
		'useful',
		'unreadable',
		'split'
	]);
});

test('cards wait outside the ranking until they have three votes', () => {
	const [none, two, three] = [slop(), slop({ useful: 1, unreadable: 1 }), slop({ useful: 3 })];
	const ids = (sort?: 'waiting') => listSlop([none, two, three], { sort }).items.map((s) => s.id);
	expect(ids()).toEqual([three.id]);
	expect(ids('waiting')).toEqual([two.id, none.id]);
});

test('filters and pages', () => {
	const ranked = { merged: true };
	const all = [slop(ranked), slop(ranked), slop(ranked), slop({ ...ranked, course: 'compilation', kind: 'exam' })];
	expect(listSlop(all, { course: 'cryptology' }).items).toHaveLength(3);
	expect(listSlop(all, { kind: 'exam' }).items).toHaveLength(1);
	expect(listSlop(all, { limit: 3 })).toMatchObject({ hasMore: true });
	expect(listSlop(all, { limit: 3, page: 2 })).toMatchObject({ hasMore: false, items: [{}] });
});

test('the deck leaves out own, voted and skipped entries; followed courses and nearly ranked cards lead', () => {
	const own = slop({ author: 'Me' });
	const [voted, skipped, busy] = [slop(), slop(), slop({ useful: 3 })];
	const almost = slop({ useful: 2 });
	const quiet = slop();
	const followed = slop({ course: 'compilation', useful: 9 });
	const deck = getDeck([own, voted, skipped, busy, quiet, almost, followed], {
		login: 'me',
		votes: new Map([[voted.id, 1]]),
		skips: { [skipped.id]: 1 },
		courses: ['compilation']
	});
	expect(deck.map((s) => s.id)).toEqual([followed.id, almost.id, quiet.id, busy.id]);
});

test('sorting state survives a round trip, junk and time', () => {
	const now = Date.now();
	const state = { daily: false, last: '2026-12-28', skips: { 4: now - 1000 } };
	expect(parseSorting(JSON.stringify(state), now)).toEqual(state);
	expect(parseSorting(JSON.stringify(state), now + 8 * 86_400_000).skips).toEqual({});
	for (const junk of [undefined, '{', 'null', '[]', '{"skips":5,"last":7}']) {
		expect(parseSorting(junk)).toEqual({ daily: true, last: null, skips: {} });
	}
	const many = Object.fromEntries(Array.from({ length: 500 }, (_, i) => [100_000 + i, now - i]));
	const kept = parseSorting(JSON.stringify({ skips: many }), now);
	expect(encodeURIComponent(JSON.stringify(kept)).length).toBeLessThan(3900);
});

test('the daily moment is stable, between 9 and 21 in Copenhagen, and comes once', () => {
	expect(aarhusTime(new Date('2026-12-28T23:30:00Z'))).toEqual({ day: '2026-12-29', minute: 30 });
	expect(aarhusTime(new Date('2026-07-01T10:00:00Z'))).toEqual({ day: '2026-07-01', minute: 720 });
	const moments = Array.from({ length: 300 }, (_, id) => promptMinute(id, '2026-12-28'));
	expect(Math.min(...moments)).toBeGreaterThanOrEqual(540);
	expect(Math.max(...moments)).toBeLessThan(1260);
	expect(new Set(moments).size).toBeGreaterThan(150);

	const m = promptMinute(42, '2026-12-28');
	const at = (minute: number) => new Date(Date.UTC(2026, 11, 28, 0, minute - 60)); // UTC+1
	const s = parseSorting(undefined);
	expect(isDue(42, s, at(m - 1))).toBe(false);
	expect(isDue(42, s, at(m))).toBe(true);
	expect(isDue(42, { ...s, last: '2026-12-28' }, at(m))).toBe(false);
	expect(isDue(42, { ...s, last: '2026-12-27' }, at(m))).toBe(true);
	expect(isDue(42, { ...s, daily: false }, at(m))).toBe(false);
});

test('sessions are unreadable, tamper-proof and expire', () => {
	const user = { id: 1, login: 'a', avatarUrl: null, token: 'secret-token' };
	const cookie = seal(user, 1000, 'k'.repeat(32));
	expect(Buffer.from(cookie, 'base64url').toString('latin1')).not.toContain('secret-token');
	expect(unseal(cookie, 'k'.repeat(32), 999)).toEqual(user);
	expect(unseal(cookie, 'k'.repeat(32), 1000)).toBeNull();
	expect(unseal(cookie, 'x'.repeat(32), 999)).toBeNull();
	const bytes = Buffer.from(cookie, 'base64url');
	bytes[40] ^= 1;
	expect(unseal(bytes.toString('base64url'), 'k'.repeat(32), 999)).toBeNull();
	expect(unseal('', 'k'.repeat(32))).toBeNull();
});

test('sign-in only returns to this site', () => {
	const o = 'https://slop.example';
	expect(safeNext('/slop?sort=new', o)).toBe('/slop?sort=new');
	for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', '/.//evil.example', 'javascript:alert(1)', null]) {
		expect(safeNext(bad, o)).toBe('/');
	}
});
