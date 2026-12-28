import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { error } from '@sveltejs/kit';
import { MATERIALS_DIR, MATERIALS_ORG } from '$app/env/private';
import { resolveLocal } from '#lib/server/materials.ts';
import type { RequestHandler } from './$types';

// Only these open in the browser. Everything else, HTML and SVG included, is a download, because it
// would otherwise run scripts on this origin.
const INLINE: Record<string, string> = {
	pdf: 'application/pdf',
	png: 'image/png',
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	gif: 'image/gif',
	webp: 'image/webp',
	txt: 'text/plain; charset=utf-8',
	md: 'text/plain; charset=utf-8'
};

export const GET: RequestHandler = async ({ params }) => {
	const full = MATERIALS_ORG ? null : await resolveLocal(MATERIALS_DIR, params.course, params.path);
	const info = full && (await stat(full));
	if (!full || !info || !info.isFile()) error(404, 'There is no file at this address.');

	const type = INLINE[full.split('.').at(-1)!.toLowerCase()];
	return new Response(Readable.toWeb(createReadStream(full)) as ReadableStream, {
		headers: {
			'content-type': type ?? 'application/octet-stream',
			'content-length': String(info.size),
			'content-disposition': type ? 'inline' : 'attachment',
			'cache-control': 'public, max-age=300',
			'x-content-type-options': 'nosniff'
		}
	});
};
