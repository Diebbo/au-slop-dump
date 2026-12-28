import { error } from '@sveltejs/kit';
import { MATERIALS_ORG } from '$app/env/private';
import { TEACHINGS } from '#lib/catalog.ts';
import { slopOrNull } from '#lib/server/app.ts';
import { renderMarkdown } from '#lib/server/markdown.ts';
import { materials, readText } from '#lib/server/source.ts';
import { countByCourse, listSlop } from '#lib/server/slop.ts';
import type { PageServerLoad } from './$types';

const IMAGE = /\.(png|jpe?g|gif|webp)$/i;
const TEXT =
	/\.(txt|csv|tex|py|java|c|h|cpp|hpp|rs|go|js|ts|ml|mli|hs|scala|sql|sh|json|ya?ml|toml|v|agda|r|m|asm|s)$/i;

export const load: PageServerLoad = async ({ params }) => {
	const course = TEACHINGS.get(params.course);
	if (!course) error(404, 'There is no course at this address.');
	const { path } = params;

	const node = await materials.get(course.url, path).catch((e) => {
		console.error(e);
		error(502, 'The material could not be loaded from GitHub Pages. Try again in a minute.');
	});
	if (!node && path) error(404, 'There is no file or folder at this address.');

	const contributeUrl = MATERIALS_ORG
		? `https://github.com/${MATERIALS_ORG}/${course.url}`
		: `/material/new?course=${course.url}${path ? `&folder=${encodeURIComponent(path)}` : ''}`;
	const base = { course, path, contributeUrl };

	if (node?.type === 'file') {
		const { entry } = node;
		const markdown = /\.md$/i.test(entry.name);
		const text = markdown || TEXT.test(entry.name) ? await readText(course.url, entry) : null;
		return {
			...base,
			file: {
				...entry,
				view: /\.pdf$/i.test(entry.name)
					? ('pdf' as const)
					: IMAGE.test(entry.name)
						? ('image' as const)
						: text === null
							? ('none' as const)
							: markdown
								? ('markdown' as const)
								: ('text' as const),
				text: markdown ? null : text,
				html: markdown && text !== null ? renderMarkdown(text) : null
			}
		};
	}

	const all = path ? [] : await slopOrNull();
	return {
		...base,
		file: null,
		entries: node?.entries ?? [],
		// Streamed: search is optional, so the listing must not wait for it.
		index: node ? materials.index(course.url).catch(() => []) : Promise.resolve([]),
		slop: all && listSlop(all, { course: course.url, limit: 5 }).items,
		slopCount: countByCourse(all ?? [])[course.url] ?? 0
	};
};
