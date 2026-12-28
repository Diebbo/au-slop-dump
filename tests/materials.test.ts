import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { localMaterials, resolveLocal, statikMaterials } from '../src/lib/server/materials.ts';

const tmp = mkdtempSync(join(tmpdir(), 'materials-'));
const root = join(tmp, 'root');
mkdirSync(join(root, 'cryptology/exams/2025'), { recursive: true });
writeFileSync(join(tmp, 'secret.txt'), 'secret');
writeFileSync(join(root, 'cryptology/notes #1.md'), '# hi');
writeFileSync(join(root, 'cryptology/.hidden'), 'x');
writeFileSync(join(root, 'cryptology/exams/2025/q.pdf'), 'x'.repeat(2500));
symlinkSync(join(tmp, 'secret.txt'), join(root, 'cryptology/leak.txt'));
afterAll(() => rmSync(tmp, { recursive: true }));

const local = localMaterials(root);

test('lists folders first and hides dotfiles and links that leave the root', async () => {
	const node = await local.get('cryptology', '');
	expect(node?.type === 'dir' && node.entries.map((e) => [e.name, e.kind])).toEqual([
		['exams', 'dir'],
		['notes #1.md', 'file']
	]);
	expect(await local.get('cryptology', 'exams/2025/q.pdf')).toMatchObject({
		type: 'file',
		entry: { size: '3 kB', href: '/raw/cryptology/exams/2025/q.pdf' }
	});
	expect((await local.index('cryptology')).map((e) => e.path)).toEqual([
		'exams/2025/q.pdf',
		'notes #1.md'
	]);
	expect(await local.get('compilation', '')).toBeNull();
});

test('refuses to leave the root', async () => {
	for (const [course, path] of [
		['cryptology', '../../secret.txt'],
		['..', 'secret.txt'],
		['cryptology', 'leak.txt'],
		['cryptology', '.hidden'],
		['cryptology', '/etc/passwd'],
		['cryptology', 'a\0b'],
		['', '']
	]) {
		expect(await resolveLocal(root, course, path), `${course}|${path}`).toBeNull();
	}
});

test('reads cartabinaria-style statik.json listings', async () => {
	const files: Record<string, unknown> = {
		'https://org.github.io/c/statik.json': {
			directories: [{ name: 'exams', path: 'exams', size: '4 kB', time: '2026-01-01T00:00:00Z', url: '' }],
			files: [
				{ name: 'a b.pdf', path: 'a b.pdf', size: '9 kB', time: '2026-01-01T00:00:00Z', url: '', mime: 'application/pdf' },
				{ name: 'site', path: 'site', size: '0 B', time: '2026-01-01T00:00:00Z', url: 'https://x.example', mime: 'text/statik-link' },
				{ name: 'bad', path: 'bad', size: '0 B', time: '2026-01-01T00:00:00Z', url: 'javascript:1', mime: 'text/statik-link' }
			]
		}
	};
	let calls = 0;
	const statik = statikMaterials('org', (async (url: string) => {
		calls++;
		return files[url] ? Response.json(files[url]) : new Response('', { status: 404 });
	}) as unknown as typeof fetch);
	const node = await statik.get('c', '');
	expect(node?.type === 'dir' && node.entries.map((e) => [e.name, e.kind, e.href])).toEqual([
		['exams', 'dir', null],
		['a b.pdf', 'file', 'https://org.github.io/c/a%20b.pdf'],
		['bad', 'link', null],
		['site', 'link', 'https://x.example']
	]);
	expect(await statik.get('c', 'a b.pdf')).toMatchObject({ type: 'file' });
	expect(calls).toBe(1); // cached
	expect(await statik.get('c', 'nope')).toBeNull();
	expect(await statik.index('c')).toEqual([]);
});
