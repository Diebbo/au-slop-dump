import { readdir, realpath, stat } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { rawOnGitHub, STATIC, to } from '../site.ts';

export type Entry = {
	name: string;
	path: string; // relative to the course root
	kind: 'dir' | 'file' | 'link';
	size: string | null;
	time: string | null;
	href: string | null; // where the raw bytes live, or the target of a link
};
export type Node = { type: 'dir'; entries: Entry[] } | { type: 'file'; entry: Entry };

export interface Materials {
	/** null when nothing exists at that path. */
	get(course: string, path: string): Promise<Node | null>;
	/** Every file in the course, for search. */
	index(course: string): Promise<Entry[]>;
}

const encodePath = (...parts: string[]) =>
	parts.filter(Boolean).join('/').split('/').map(encodeURIComponent).join('/');

// Only these open in the browser. Everything else, HTML and SVG included, is a download, because it
// would otherwise run scripts on this origin.
export const INLINE: Record<string, string> = {
	pdf: 'application/pdf',
	png: 'image/png',
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	gif: 'image/gif',
	webp: 'image/webp',
	txt: 'text/plain; charset=utf-8',
	md: 'text/plain; charset=utf-8'
};
export const extension = (path: string) => path.split('.').at(-1)!.toLowerCase();

// GitHub Pages cannot be told to offer a file as a download, so there the rest stays on GitHub.
const rawUrl = (path: string) =>
	STATIC && !(extension(path) in INLINE) ? rawOnGitHub(path) : to(`/raw/${path}`);

export const isClean = (path: string) =>
	path === '' || path.split('/').every((p) => p !== '' && !p.startsWith('.') && !/[\\\0]/.test(p));

function formatSize(bytes: number): string {
	if (bytes < 1000) return `${bytes} B`;
	if (bytes < 1e6) return `${(bytes / 1e3).toFixed(0)} kB`;
	return `${(bytes / 1e6).toFixed(1)} MB`;
}

const byName = (a: Entry, b: Entry) =>
	Number(b.kind === 'dir') - Number(a.kind === 'dir') ||
	a.name.localeCompare(b.name, 'en', { numeric: true });

/** Resolves a path inside root, refusing dotfiles, traversal and symlinks that lead outside. */
export async function resolveLocal(root: string, course: string, path: string) {
	if (!course || !isClean(course) || !isClean(path)) return null;
	try {
		const base = await realpath(root);
		const full = await realpath(join(base, course, path));
		return full.startsWith(base + sep) ? full : null;
	} catch {
		return null;
	}
}

export function localMaterials(root: string): Materials {
	async function describe(course: string, path: string): Promise<Entry | null> {
		const full = await resolveLocal(root, course, path);
		if (!full) return null;
		const s = await stat(full);
		const dir = s.isDirectory();
		if (!dir && !s.isFile()) return null;
		return {
			name: path.split('/').at(-1)!,
			path,
			kind: dir ? 'dir' : 'file',
			size: dir ? null : formatSize(s.size),
			time: s.mtime.toISOString(),
			href: dir ? null : rawUrl(encodePath(course, path))
		};
	}

	async function list(course: string, path: string): Promise<Entry[]> {
		const full = await resolveLocal(root, course, path);
		if (!full) return [];
		const names = (await readdir(full)).filter((n) => !n.startsWith('.'));
		const entries = await Promise.all(
			names.map((n) => describe(course, path ? `${path}/${n}` : n))
		);
		return entries.filter((e) => e !== null).sort(byName);
	}

	async function walk(course: string, path: string, depth: number): Promise<Entry[]> {
		if (depth > 8) return [];
		const entries = await list(course, path);
		const nested = await Promise.all(
			entries.map((e) => (e.kind === 'dir' ? walk(course, e.path, depth + 1) : [e]))
		);
		return nested.flat();
	}

	return {
		async get(course, path) {
			const entry = await describe(course, path);
			if (!entry) return null;
			return entry.kind === 'dir'
				? { type: 'dir', entries: await list(course, path) }
				: { type: 'file', entry };
		},
		index: (course) => walk(course, '', 0)
	};
}

type StatikEntry = { name: string; path: string; size: string; time: string; url: string };
type StatikFile = StatikEntry & { mime: string };
type Statik = { directories?: StatikEntry[]; files?: StatikFile[] };

const CACHE_MS = 5 * 60 * 1000;

/** Reads the statik.json / fuzzy.json files that cartabinaria-style repos publish on GitHub Pages. */
export function statikMaterials(org: string, fetcher: typeof fetch = fetch): Materials {
	const origin = `https://${org}.github.io`;
	const cache = new Map<string, { until: number; value: Promise<unknown> }>();

	function load<T>(url: string): Promise<T | null> {
		const hit = cache.get(url);
		if (hit && hit.until > Date.now()) return hit.value as Promise<T | null>;
		const value = fetcher(url, { signal: AbortSignal.timeout(10_000) }).then((r) => {
			if (r.status === 404) return null;
			if (!r.ok) throw new Error(`${url} answered ${r.status}`);
			return r.json();
		});
		if (cache.size > 500) cache.clear();
		cache.set(url, { until: Date.now() + CACHE_MS, value });
		value.catch(() => cache.delete(url)); // do not remember failures
		return value;
	}

	const toEntry = (course: string, dir: string, e: StatikEntry | StatikFile): Entry => {
		const path = dir ? `${dir}/${e.name}` : e.name;
		const link = 'mime' in e && e.mime === 'text/statik-link';
		const external = link && /^https?:\/\//.test(e.url) ? e.url : null;
		return {
			name: e.name,
			path,
			kind: link ? 'link' : 'mime' in e ? 'file' : 'dir',
			size: 'mime' in e && !link ? e.size : null,
			time: e.time,
			href: link ? external : 'mime' in e ? `${origin}/${encodePath(course, path)}` : null
		};
	};

	const listing = (course: string, dir: string) =>
		load<Statik>(`${origin}/${encodePath(course, dir)}/statik.json`);

	return {
		async get(course, path) {
			if (!isClean(course) || !isClean(path)) return null;
			const parent = path.split('/').slice(0, -1).join('/');
			if (path) {
				const siblings = await listing(course, parent);
				const name = path.split('/').at(-1);
				const file = siblings?.files?.find((f) => f.name === name);
				if (file) return { type: 'file', entry: toEntry(course, parent, file) };
			}
			const dir = await listing(course, path);
			if (!dir) return null;
			const all = [...(dir.directories ?? []), ...(dir.files ?? [])];
			return { type: 'dir', entries: all.map((e) => toEntry(course, path, e)).sort(byName) };
		},
		async index(course) {
			if (!isClean(course)) return [];
			const files = await load<StatikFile[]>(`${origin}/${encodePath(course)}/fuzzy.json`);
			return (files ?? []).map((f) =>
				toEntry(course, f.path.split('/').slice(0, -1).join('/'), { ...f, size: '', time: '' })
			);
		}
	};
}
