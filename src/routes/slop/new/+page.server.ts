import { fail, redirect } from '@sveltejs/kit';
import { TEACHINGS } from '#lib/catalog.ts';
import { explain, hub } from '#lib/server/app.ts';
import { renderMarkdown } from '#lib/server/markdown.ts';
import { LIMITS, validateCard, type Card } from '../../../../plugin/scripts/card.mjs';
import type { Actions, PageServerLoad } from './$types';

export const prerender = false; // needs an account, so it is not in the GitHub Pages copy

export const load: PageServerLoad = ({ locals, url }) => {
	if (!locals.user) redirect(302, `/auth/login?next=${encodeURIComponent(url.pathname + url.search)}`);
	return {
		courses: [...TEACHINGS.values()].map(({ url, name }) => ({ url, name })),
		course: url.searchParams.get('course') ?? '',
		limits: LIMITS
	};
};

async function readDraft(request: Request): Promise<Card> {
	const form = await request.formData();
	const field = (name: string) => {
		const v = form.get(name);
		return typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim() : '';
	};
	return {
		course: field('course'),
		kind: field('kind'),
		title: field('title'),
		prompt: field('prompt'),
		model: field('model'),
		body: field('body'),
		sourceUrl: field('sourceUrl')
	};
}

type Errors = Partial<Record<keyof Card | 'form', string>>;

export const actions: Actions = {
	preview: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { errors: { form: 'Sign in again to continue.' } as Errors });
		const draft = await readDraft(request);
		if (draft.body.length > LIMITS.body) {
			return fail(400, { draft, errors: validateCard(draft, () => true) as Errors });
		}
		return { draft, preview: renderMarkdown(draft.body) };
	},
	publish: async ({ request, locals }) => {
		const draft = await readDraft(request);
		if (!locals.user) {
			return fail(401, { draft, errors: { form: 'Sign in again to continue.' } as Errors });
		}
		const errors: Errors = validateCard(draft, (id) => TEACHINGS.has(id));
		if (Object.keys(errors).length) return fail(400, { draft, errors });
		let id: number;
		try {
			id = await hub.post(locals.user, draft);
		} catch (e) {
			const { status, message } = explain(e);
			return fail(status, { draft, errors: { form: message } as Errors });
		}
		redirect(303, `/slop/${id}`);
	}
};
