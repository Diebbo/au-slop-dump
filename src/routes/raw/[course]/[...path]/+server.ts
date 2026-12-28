import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { error } from '@sveltejs/kit';
import { MATERIALS_DIR, MATERIALS_ORG } from '$app/env/private';
import { extension, INLINE, resolveLocal } from '#lib/server/materials.ts';
import { STATIC } from '#lib/site.ts';
import type { RequestHandler } from './$types';

export const prerender = STATIC;

export const GET: RequestHandler = async ({ params }) => {
	const full = MATERIALS_ORG ? null : await resolveLocal(MATERIALS_DIR, params.course, params.path);
	const info = full && (await stat(full));
	if (!full || !info || !info.isFile()) error(404, 'There is no file at this address.');

	const type = INLINE[extension(full)];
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
