import { dev } from '$app/env';
import {
	GITHUB_API_URL,
	GITHUB_APP_PRIVATE_KEY,
	GITHUB_CLIENT_ID,
	GITHUB_TOKEN,
	SESSION_SECRET,
	SLOP_REPO
} from '$app/env/private';
import config from '../../../plugin/config.json' with { type: 'json' };
import { TEACHINGS } from '../catalog.ts';
import { STATIC } from '../site.ts';
import { createHub, GitHubError } from './hub.ts';
import type { Slop } from './slop.ts';

export const REPO = SLOP_REPO || config.repo;

export const hub = createHub({
	repo: REPO || 'not/configured',
	apiUrl: GITHUB_API_URL,
	token: GITHUB_TOKEN,
	app: GITHUB_APP_PRIVATE_KEY
		? { clientId: GITHUB_CLIENT_ID, privateKey: GITHUB_APP_PRIVATE_KEY }
		: undefined,
	courseExists: (course) => TEACHINGS.has(course)
});

/** Empty when sessions cannot be protected, which turns sign-in off. */
export const sessionSecret =
	SESSION_SECRET.length >= 32 ? SESSION_SECRET : dev ? 'development only' : '';

/** For pages that are still worth showing while GitHub is down. */
export async function slopOrNull(): Promise<Slop[] | null> {
	try {
		return await hub.all();
	} catch (e) {
		if (STATIC) throw e; // never publish a copy without entries
		console.error('Entries could not be loaded:', e instanceof Error ? e.message : e);
		return null;
	}
}

/** Turns a GitHub failure into something a person can act on. */
export function explain(e: unknown): { status: number; message: string } {
	if (e instanceof GitHubError) {
		if (e.status === 401) {
			return {
				status: 401,
				message: 'GitHub no longer accepts your sign-in. Sign out in settings, then sign in again.'
			};
		}
		if ([403, 404, 409, 429].includes(e.status)) return { status: e.status, message: e.message };
	}
	console.error(e);
	return { status: 502, message: 'GitHub did not respond as expected. Try again in a minute.' };
}
