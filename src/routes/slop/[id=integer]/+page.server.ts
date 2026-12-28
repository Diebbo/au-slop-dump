import { error, fail, redirect } from '@sveltejs/kit';
import { courseName } from '#lib/catalog.ts';
import { explain, hub } from '#lib/server/app.ts';
import { renderMarkdown } from '#lib/server/markdown.ts';
import { isAuthor, isRanked } from '#lib/server/slop.ts';
import { STATIC } from '#lib/site.ts';
import type { Actions, EntryGenerator, PageServerLoad } from './$types';

function stop(e: unknown): never {
	const { status, message } = explain(e);
	error(status, message);
}

export const entries: EntryGenerator = async () =>
	STATIC ? (await hub.all()).map((s) => ({ id: s.id })) : [];

export const load: PageServerLoad = async ({ params, locals }) => {
	const found = await hub.find(params.id).catch(stop);
	if (!found) error(404, 'This entry does not exist, or it was turned down.');
	const { body, nodeId, own: _, draft, ...slop } = found;
	const { user } = locals;
	const own = !!user && isAuthor(found, user.login);
	const votes = user && !own ? await hub.votesOf(user).catch(() => null) : null;
	return {
		slop: { ...slop, ranked: isRanked(found), courseName: courseName(slop.course), html: renderMarkdown(body) },
		mine: votes?.get(slop.id) ?? null,
		own
	};
};

export const actions: Actions = STATIC ? (undefined as never) : {
	vote: async ({ params, locals, request }) => {
		if (!locals.user) redirect(303, `/auth/login?next=/slop/${params.id}`);
		const raw = (await request.formData()).get('value');
		const value = raw === '1' ? 1 : raw === '-1' ? -1 : raw === 'none' ? null : undefined;
		if (value === undefined) return fail(400, { error: 'That is not a valid vote.' });
		try {
			await hub.vote(locals.user, params.id, value);
		} catch (e) {
			const { status, message } = explain(e);
			return fail(status, { error: message });
		}
	},
	withdraw: async ({ params, locals }) => {
		if (!locals.user) redirect(303, `/auth/login?next=/slop/${params.id}`);
		const slop = await hub.withdraw(locals.user, params.id).catch(stop);
		redirect(303, `/slop?course=${slop.course}`);
	}
};
