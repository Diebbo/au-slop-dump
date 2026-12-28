import { readFile, stat } from 'node:fs/promises';
import { MATERIALS_DIR, MATERIALS_ORG } from '$app/env/private';
import { localMaterials, resolveLocal, statikMaterials, type Entry } from './materials.ts';

export const materials = MATERIALS_ORG
	? statikMaterials(MATERIALS_ORG)
	: localMaterials(MATERIALS_DIR);

const MAX_TEXT = 1_000_000;

/** File contents for inline display, or null if it is too big or unavailable. */
export async function readText(course: string, entry: Entry): Promise<string | null> {
	if (MATERIALS_ORG) {
		const res = await fetch(entry.href!, { signal: AbortSignal.timeout(10_000) });
		if (!res.ok || Number(res.headers.get('content-length')) > MAX_TEXT) return null;
		return (await res.text()).slice(0, MAX_TEXT);
	}
	const full = await resolveLocal(MATERIALS_DIR, course, entry.path);
	if (!full || (await stat(full)).size > MAX_TEXT) return null;
	return readFile(full, 'utf8');
}
