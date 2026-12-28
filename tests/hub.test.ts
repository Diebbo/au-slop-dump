import { execFile } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { parseCard, writeCard } from '../plugin/scripts/card.mjs';
import { FAKE_REPO, startFakeGitHub, type FakeGitHub } from '../scripts/fake-github.ts';
import { createHub, DAILY_POSTS, type Hub } from '../src/lib/server/hub.ts';

let github: FakeGitHub;
let hub: Hub;
const newHub = () =>
	createHub({
		repo: FAKE_REPO,
		apiUrl: github.url,
		app: { clientId: 'cid', privateKey: github.privateKey.replaceAll('\n', '\\n') },
		courseExists: (c) => c === 'cryptology'
	});
const user = (login: string) => ({ id: login.length, login, token: `t-${login}` });
const card = (over = {}) => ({
	course: 'cryptology',
	kind: 'notes',
	title: 'RSA',
	prompt: 'Why?',
	model: 'M',
	body: 'Because.',
	sourceUrl: '',
	...over
});
const addPull = (over: object = {}) =>
	github.addPull({
		title: 'x',
		body: writeCard(card()),
		state: 'OPEN',
		author: 'ann',
		createdAt: new Date().toISOString(),
		files: {},
		...over
	});

beforeEach(async () => {
	github = await startFakeGitHub();
	hub = newHub();
});
afterEach(() => github.close());

test('posting opens a pull request as the app and credits the student', async () => {
	const id = await hub.post(user('ann'), card());
	const pull = github.pulls[id - 1];
	expect(pull).toMatchObject({ author: 'slop-app[bot]', title: 'RSA', state: 'OPEN', draft: true });
	const [[path, base64]] = Object.entries(pull.files);
	expect(path).toMatch(/^slop\/cryptology\/rsa-\w{6}\.md$/);
	expect(Buffer.from(base64, 'base64').toString()).toBe(pull.body);
	expect(github.log[0]).toContain('Co-authored-by: ann <3+ann@users.noreply.github.com>');
	expect(await hub.find(id)).toMatchObject({ author: 'ann', byBot: true }); // at once
	expect(await newHub().find(id)).toMatchObject({ author: 'ann', byBot: true }); // and after a reload
});

test('only real, open or merged cards are listed, with the right author', async () => {
	addPull({ state: 'MERGED' });
	addPull({ state: 'CLOSED' });
	addPull({ body: 'Fix typo' });
	addPull({ body: writeCard(card({ course: 'unknown' })) });
	addPull({ author: 'mallory', body: writeCard(card({ author: 'ann' })) }); // claims to be ann
	expect((await hub.all()).map((s) => [s.id, s.author, s.merged])).toEqual([
		[5, 'mallory', false],
		[1, 'ann', true]
	]);
});

test('a vote is one reaction by that person, which can be changed and taken back', async () => {
	const { number: id, reactions } = addPull();
	github.react(id, 'zoe', 'THUMBS_UP');
	github.react(id, 'zoe', 'HEART');
	const who = (c: string) => [...(reactions.get(c) ?? [])];
	expect(await hub.vote(user('bob'), id, 1)).toEqual({ useful: 2, unreadable: 0 });
	expect(await hub.vote(user('bob'), id, 1)).toEqual({ useful: 2, unreadable: 0 });
	expect(await hub.vote(user('bob'), id, -1)).toEqual({ useful: 1, unreadable: 1 });
	expect([who('THUMBS_UP'), who('THUMBS_DOWN')]).toEqual([['zoe'], ['bob']]);
	expect(await hub.vote(user('bob'), id, null)).toEqual({ useful: 1, unreadable: 0 });
	await expect(hub.vote(user('ann'), id, 1)).rejects.toMatchObject({ status: 403 });
	await expect(hub.vote(user('bob'), 99, 1)).rejects.toMatchObject({ status: 404 });
});

test('the third vote takes a card out of draft, and the author does not count', async () => {
	const id = await hub.post(user('ann'), card());
	github.react(id, 'ann', 'THUMBS_UP');
	hub = newHub();
	expect(await hub.find(id)).toMatchObject({ useful: 0, draft: true });
	await hub.vote(user('bob'), id, 1);
	expect(await hub.vote(user('eve'), id, -1)).toEqual({ useful: 1, unreadable: 1 });
	expect(github.pulls[0].draft).toBe(true);
	await hub.vote(user('zoe'), id, 1);
	expect(github.pulls[0].draft).toBe(false);
});

test('cards labelled as noise are not on the site', async () => {
	addPull({ labels: new Map([['noise', 'owner']]) });
	expect(await hub.all()).toEqual([]);
});

test('votes cast directly on GitHub count as voted', async () => {
	const { number: id } = addPull();
	github.react(id, 'bob', 'THUMBS_DOWN');
	expect([...(await hub.votesOf(user('bob')))]).toEqual([[id, -1]]);
});

test('long lists are read page by page', async () => {
	for (let i = 0; i < 120; i++) addPull();
	expect(await hub.all()).toHaveLength(120);
	github.react(1, 'bob', 'THUMBS_UP');
	expect((await hub.votesOf(user('bob'))).get(1)).toBe(1);
});

test('only the author can withdraw, and only before it is merged', async () => {
	const viaSite = await hub.post(user('ann'), card());
	const viaPlugin = addPull({ author: 'ann' }).number;
	const merged = addPull({ state: 'MERGED' }).number;
	hub = newHub();
	await expect(hub.withdraw(user('bob'), viaSite)).rejects.toMatchObject({ status: 403 });
	await expect(hub.withdraw(user('ann'), merged)).rejects.toMatchObject({ status: 409 });
	await hub.withdraw(user('ann'), viaSite);
	await hub.withdraw(user('ann'), viaPlugin);
	expect(github.pulls.map((p) => p.state)).toEqual(['CLOSED', 'CLOSED', 'MERGED']);
	expect((await hub.all()).map((s) => s.id)).toEqual([merged]);
});

test('material goes into the course folder, and posts of both kinds are limited', async () => {
	const files = [{ name: 'q 1.pdf', base64: Buffer.from('x').toString('base64') }];
	const upload = { course: 'cryptology', courseName: 'Cryptology', folder: 'exams/2025', note: 'hi @bob', files };
	const url = await hub.addMaterial(user('ann'), upload);
	expect(url).toContain('/pull/1');
	expect(Object.keys(github.pulls[0].files)).toEqual(['materials/cryptology/exams/2025/q 1.pdf']);
	expect(github.pulls[0].draft).toBe(false); // reviewed, not ranked
	expect(github.pulls[0].body).not.toContain('@bob');
	expect(await hub.all()).toEqual([]); // not slop

	for (let i = 1; i < DAILY_POSTS; i++) await hub.post(user('ann'), card());
	await expect(hub.post(user('ann'), card())).rejects.toMatchObject({ status: 429 });
	await expect(newHub().post(user('ann'), card())).rejects.toMatchObject({ status: 429 });
	await hub.post(user('bob'), card());
});

test('the plugin script posts from a fork, as the student', async () => {
	const file = join(mkdtempSync(join(tmpdir(), 'slop-')), 'card.md');
	const run = (login: string, ...args: string[]) =>
		promisify(execFile)(process.execPath, ['plugin/scripts/post.mjs', ...args], {
			env: { ...process.env, SLOP_REPO: FAKE_REPO, GITHUB_API_URL: github.url, SLOP_GITHUB_TOKEN: `t-${login}` }
		});

	expect((await run('eve', 'courses')).stdout).toContain('cryptology\tCryptology');

	writeFileSync(file, writeCard(card({ body: 'write to jane@corp.dk', course: 'nope' })));
	await expect(run('eve', file)).rejects.toMatchObject({
		stderr: expect.stringMatching(/course: Pick[\s\S]*body: This contains an email/)
	});
	expect(github.pulls).toHaveLength(0);

	writeFileSync(file, writeCard(card({ author: 'ann' })));
	await run('eve', '--check', file);
	expect(github.pulls).toHaveLength(0);
	const [fork, direct] = await Promise.all([run('eve', file), run('owner', file)]);
	expect(fork.stdout).toMatch(/^Posted as a draft: https:\/\/github\.com\/demo\/slop\/pull\/\d/);
	expect(direct.stdout).toContain('after 3 votes');
	expect(github.pulls.map((p) => p.author).sort()).toEqual(['eve', 'owner']);
	expect(parseCard(github.pulls[0].body)?.author).toBeUndefined();
	expect(await hub.all()).toHaveLength(2);
}, 20_000);
