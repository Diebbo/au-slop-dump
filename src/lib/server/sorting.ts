import { createHash } from 'node:crypto';

/** Per-browser voting state. Votes themselves are reactions on GitHub. */
export type Sorting = {
	daily: boolean;
	last: string | null; // the day the prompt was last shown, YYYY-MM-DD in Copenhagen
	skips: Record<string, number>; // entry number to the time it was skipped
};

export const SORTING_COOKIE = 'sorting';
const SKIP_COOLDOWN = 7 * 24 * 60 * 60 * 1000;
const MAX_SKIPS = 100; // keeps the cookie well under the 4 kB limit

export function parseSorting(raw: string | undefined, now = Date.now()): Sorting {
	let v: Record<string, unknown> = {};
	try {
		v = Object(JSON.parse(raw ?? '{}'));
	} catch {
		// A corrupt cookie just means a fresh start.
	}
	const skips = Object.entries(Object(v.skips))
		.filter((e): e is [string, number] => /^\d+$/.test(e[0]) && typeof e[1] === 'number')
		.filter(([, at]) => at > now - SKIP_COOLDOWN && at <= now)
		.sort((a, b) => b[1] - a[1])
		.slice(0, MAX_SKIPS);
	return {
		daily: v.daily !== false,
		last: typeof v.last === 'string' && /^\d{4}-\d\d-\d\d$/.test(v.last) ? v.last : null,
		skips: Object.fromEntries(skips)
	};
}

const OPENS = 9 * 60;
const CLOSES = 21 * 60;

const clock = new Intl.DateTimeFormat('sv-SE', {
	timeZone: 'Europe/Copenhagen',
	dateStyle: 'short',
	timeStyle: 'short'
});

export function aarhusTime(now: Date): { day: string; minute: number } {
	const [day, time] = clock.format(now).split(' ');
	const [h, m] = time.split(':').map(Number);
	return { day, minute: h * 60 + m };
}

/** A different moment for every person and day, stable so that reloading never re-rolls it. */
export function promptMinute(userId: number, day: string): number {
	const n = createHash('sha256').update(`${userId}:${day}`).digest().readUInt32BE(0);
	return OPENS + (n % (CLOSES - OPENS));
}

export function isDue(userId: number, sorting: Sorting, now = new Date()): boolean {
	if (!sorting.daily) return false;
	const { day, minute } = aarhusTime(now);
	return sorting.last !== day && minute >= promptMinute(userId, day);
}
