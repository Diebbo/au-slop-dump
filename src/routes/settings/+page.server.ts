import { redirect } from '@sveltejs/kit';
import { DEGREES } from '#lib/catalog.ts';
import { parsePrefs, PREFS_COOKIE } from '#lib/prefs.ts';
import { cookieOptions, saveSorting, YEAR } from '#lib/server/cookies.ts';
import { SESSION_COOKIE } from '#lib/server/session.ts';
import type { Actions, PageServerLoad } from './$types';

export const prerender = false; // needs an account, so it is not in the GitHub Pages copy

export const load: PageServerLoad = () => ({
	degrees: DEGREES.map(({ id, name }) => ({ id, name }))
});

export const actions: Actions = {
	save: async ({ request, cookies, locals, url }) => {
		const form = await request.formData();
		const prefs = parsePrefs(
			JSON.stringify({
				theme: form.get('theme'),
				newTab: form.get('newTab') === 'on',
				degree: form.get('degree')
			})
		);
		cookies.set(PREFS_COOKIE, JSON.stringify(prefs), cookieOptions(url, YEAR));
		// The checkbox is only on the page for people who are signed in.
		if (locals.user) {
			saveSorting(cookies, url, { ...locals.sorting, daily: form.get('daily') === 'on' });
		}
		return { saved: true };
	},
	stopDaily: ({ cookies, locals, url }) => {
		saveSorting(cookies, url, { ...locals.sorting, daily: false });
	},
	signOut: ({ cookies }) => {
		cookies.delete(SESSION_COOKIE, { path: '/' });
		redirect(303, '/');
	}
};
