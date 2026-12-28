import { error } from '@sveltejs/kit';
import { explain, hub } from '#lib/server/app.ts';
import { saveSorting } from '#lib/server/cookies.ts';
import type { RequestHandler } from './$types';

/** value: 1 useful, -1 unreadable, 0 skip, null take back */
export const POST: RequestHandler = async ({ request, locals, cookies, url }) => {
	const { user, sorting } = locals;
	if (!user) error(401, 'Sign in to vote.');
	// Requiring JSON forces a CORS preflight, which other sites fail.
	if (!request.headers.get('content-type')?.startsWith('application/json')) {
		error(415, 'Send JSON.');
	}
	const { slopId, value } = Object((await request.json().catch(() => null)) ?? {});
	if (!Number.isSafeInteger(slopId) || ![1, -1, 0, null].includes(value)) {
		error(400, 'That is not a valid vote.');
	}

	if (value === 0 || slopId in sorting.skips) {
		const { [slopId]: _, ...skips } = sorting.skips;
		if (value === 0) skips[slopId] = Date.now();
		saveSorting(cookies, url, { ...sorting, skips });
	}
	if (value === 0) return Response.json({ useful: 0, unreadable: 0 });

	try {
		return Response.json(await hub.vote(user, slopId, value));
	} catch (e) {
		const { status, message } = explain(e);
		error(status, message);
	}
};
