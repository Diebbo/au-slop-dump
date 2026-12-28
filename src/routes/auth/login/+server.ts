import { error, redirect } from '@sveltejs/kit';
import { dev } from '$app/env';
import {
	GITHUB_API_URL,
	GITHUB_CLIENT_ID,
	GITHUB_CLIENT_SECRET,
	GITHUB_TOKEN,
	GITHUB_URL
} from '$app/env/private';
import { sessionSecret } from '#lib/server/app.ts';
import { cookieOptions } from '#lib/server/cookies.ts';
import {
	randomToken,
	safeNext,
	seal,
	SESSION_COOKIE,
	SESSION_SECONDS
} from '#lib/server/session.ts';
import { client } from '../../../../plugin/scripts/github.mjs';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, cookies }) => {
	const next = safeNext(url.searchParams.get('next'), url.origin);

	if (!GITHUB_CLIENT_ID || !GITHUB_CLIENT_SECRET || !sessionSecret) {
		// Under `npm run dev` you are whoever GITHUB_TOKEN belongs to. Never in a build.
		if (dev && GITHUB_TOKEN) {
			const me = await client({ token: GITHUB_TOKEN, url: GITHUB_API_URL }).rest('GET', '/user');
			const user = { id: me.id, login: me.login, avatarUrl: me.avatar_url, token: GITHUB_TOKEN };
			const session = seal(user, Date.now() + SESSION_SECONDS * 1000, sessionSecret);
			cookies.set(SESSION_COOKIE, session, cookieOptions(url, SESSION_SECONDS));
			redirect(302, next);
		}
		error(
			503,
			dev
				? 'Set GITHUB_TOKEN in .env to sign in, or start the site with "npm run demo".'
				: 'GitHub sign-in has not been set up on this server yet.'
		);
	}

	const state = randomToken();
	cookies.set('oauth', JSON.stringify({ state, next }), {
		...cookieOptions(url, 600),
		path: '/auth'
	});

	// A GitHub App has no scopes: it can do only what the app is allowed to, in this repository only.
	const target = new URL('/login/oauth/authorize', GITHUB_URL);
	target.search = new URLSearchParams({
		client_id: GITHUB_CLIENT_ID,
		redirect_uri: `${url.origin}/auth/callback`,
		state
	}).toString();
	redirect(302, target.href, { external: [target.origin] });
};
