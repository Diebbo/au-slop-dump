import { error, fail, redirect } from '@sveltejs/kit';
import { MATERIALS_ORG } from '$app/env/private';
import { TEACHINGS } from '#lib/catalog.ts';
import { explain, hub } from '#lib/server/app.ts';
import { isClean } from '#lib/server/materials.ts';
import type { Actions, PageServerLoad } from './$types';

export const prerender = false; // needs an account, so it is not in the GitHub Pages copy

const MAX_FILES = 20;
const MAX_BYTES = 10_000_000; // `npm start` accepts request bodies slightly larger than this

export const load: PageServerLoad = ({ locals, url }) => {
	if (MATERIALS_ORG) error(404, 'Material is added directly in the repository of each course.');
	if (!locals.user) redirect(302, `/auth/login?next=${encodeURIComponent(url.pathname + url.search)}`);
	return {
		courses: [...TEACHINGS.values()].map(({ url, name }) => ({ url, name })),
		course: url.searchParams.get('course') ?? '',
		folder: url.searchParams.get('folder') ?? ''
	};
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const form = await request.formData();
		const text = (name: string) => String(form.get(name) ?? '').trim();
		const draft = { course: text('course'), folder: text('folder'), note: text('note') };
		const no = (status: number, message: string) => fail(status, { draft, message });

		if (!locals.user) return no(401, 'Sign in again to continue.');
		const course = TEACHINGS.get(draft.course);
		if (!course) return no(400, 'Pick the course this belongs to.');
		const folder = draft.folder.replace(/^\/+|\/+$/g, '');
		if (!isClean(folder) || folder.length > 200) {
			return no(400, 'Write the folder like notes or exams/2025.');
		}
		if (draft.note.length > 2000) return no(400, 'Keep the note under 2000 characters.');

		const files = form.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
		if (!files.length) return no(400, 'Choose at least one file.');
		if (files.length > MAX_FILES) return no(400, `Send at most ${MAX_FILES} files at a time.`);
		if (files.reduce((sum, f) => sum + f.size, 0) > MAX_BYTES) {
			return no(413, 'These files are over 10 MB together. Send fewer at a time.');
		}
		const names = files.map((f) => f.name.normalize('NFC'));
		const bad = names.find((n) => !n || n.includes('/') || /[\x00-\x1f`]/.test(n) || !isClean(n));
		if (bad !== undefined) return no(400, `Rename “${bad}”: it has characters that cannot be used.`);
		if (new Set(names).size < names.length) return no(400, 'Two of these files have the same name.');

		try {
			const url = await hub.addMaterial(locals.user, {
				course: course.url,
				courseName: course.name,
				folder,
				note: draft.note,
				files: await Promise.all(
					files.map(async (f, i) => ({
						name: names[i],
						base64: Buffer.from(await f.arrayBuffer()).toString('base64')
					}))
				)
			});
			return { opened: url };
		} catch (e) {
			const { status, message } = explain(e);
			return no(status, message);
		}
	}
};
