import { error, redirect } from '@sveltejs/kit';
import {
	GITHUB_API_URL,
	GITHUB_CLIENT_ID,
	GITHUB_CLIENT_SECRET,
	GITHUB_URL
} from '$app/env/private';
import { sessionSecret } from '#lib/server/app.ts';
import { cookieOptions } from '#lib/server/cookies.ts';
import { safeNext, seal, SESSION_COOKIE, SESSION_SECONDS } from '#lib/server/session.ts';
import { client } from '../../../../plugin/scripts/github.mjs';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, cookies, fetch }) => {
	let saved: { state?: string; next?: string } = {};
	try {
		saved = JSON.parse(cookies.get('oauth') ?? '{}');
	} catch {
		// Treated as a missing state below.
	}
	cookies.delete('oauth', { path: '/auth' });

	const next = safeNext(saved.next, url.origin);
	if (url.searchParams.get('error')) redirect(302, next); // declined on GitHub's side

	const code = url.searchParams.get('code');
	if (!sessionSecret || !code || !saved.state || url.searchParams.get('state') !== saved.state) {
		error(400, 'That sign-in link has expired. Try signing in again.');
	}

	const res = await fetch(new URL('/login/oauth/access_token', GITHUB_URL), {
		method: 'POST',
		headers: { accept: 'application/json', 'content-type': 'application/json' },
		body: JSON.stringify({
			client_id: GITHUB_CLIENT_ID,
			client_secret: GITHUB_CLIENT_SECRET,
			code,
			redirect_uri: `${url.origin}/auth/callback`
		})
	});
	const { access_token, expires_in } = res.ok ? await res.json() : {};
	if (!access_token) error(502, 'GitHub did not confirm the sign-in. Try again.');

	const me = await client({ token: access_token, url: GITHUB_API_URL })
		.rest('GET', '/user')
		.catch(() => error(502, 'GitHub did not return your profile. Try again.'));

	// The session never outlives the token, which expires after 8 hours if the app is set up that way.
	const seconds = Math.min(SESSION_SECONDS, Number(expires_in) || SESSION_SECONDS);
	const user = { id: me.id, login: me.login, avatarUrl: me.avatar_url, token: access_token };
	const session = seal(user, Date.now() + seconds * 1000, sessionSecret);
	cookies.set(SESSION_COOKIE, session, cookieOptions(url, seconds));
	redirect(302, next);
};
