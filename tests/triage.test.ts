import { afterEach, beforeEach, expect, test } from 'vitest';
import { writeCard } from '../plugin/scripts/card.mjs';
import { triage } from '../scripts/triage.mjs';
import { FAKE_REPO, startFakeGitHub, type FakeGitHub } from '../scripts/fake-github.ts';

let github: FakeGitHub;
let n = 0;
const PATH = 'slop/cryptology/rsa-1.md';
const b64 = (s: string) => Buffer.from(s).toString('base64');
const cardText = (over = {}) =>
	writeCard({
		course: 'cryptology',
		kind: 'notes',
		title: 'RSA',
		prompt: `Why? ${++n}`,
		model: 'M',
		body: 'Because encryption is deterministic.',
		sourceUrl: '',
		...over
	});
const add = (over: Partial<Parameters<FakeGitHub['addPull']>[0]> = {}) => {
	const body = over.body ?? cardText();
	return github.addPull({
		title: 'x',
		body,
		state: 'OPEN',
		author: 'ann',
		createdAt: new Date().toISOString(),
		files: { [PATH]: b64(body) },
		...over
	});
};
const run = (dryRun = false) =>
	triage({
		repo: FAKE_REPO,
		token: 't-slop-app[bot]',
		apiUrl: github.url,
		needed: 3,
		courseExists: (c) => c === 'cryptology',
		dryRun,
		log: () => {}
	});
const labels = (p: { labels: Map<string, string> }) => [...p.labels.keys()].sort();

beforeEach(async () => {
	github = await startFakeGitHub();
});
afterEach(() => github.close());

test('cards wait in draft for votes, then get a verdict', async () => {
	const card = add();
	await run();
	expect([labels(card), card.draft]).toEqual([['needs votes', 'slop'], true]);

	for (const who of ['ann', 'bob', 'eve']) github.react(card.number, who, 'THUMBS_UP');
	await run();
	expect(card.draft).toBe(true); // ann wrote it, so that is two votes

	github.react(card.number, 'zoe', 'THUMBS_DOWN');
	await run();
	expect([labels(card), card.draft]).toEqual([['slop', 'useful'], false]);
	expect(card.comments).toEqual([]);
});

test('material and code are told apart from slop and never drafted', async () => {
	const material = add({ body: '', files: { 'materials/cryptology/notes/a.pdf': '' } });
	const code = add({ body: 'Fix the header on phones', files: { 'src/app.css': '' } });
	const mine = add({ body: '', files: { 'src/app.css': '' }, association: 'OWNER' });
	await run();
	expect([material, code, mine].map((p) => [labels(p), p.draft])).toEqual([
		[['material'], false],
		[['code'], false],
		[['code'], false]
	]);
});

test('noise is labelled and explained once', async () => {
	const text = cardText();
	const original = add({ body: text });
	const noisy = {
		copy: add({ body: text }),
		empty: add({ body: cardText({ body: 'ok' }) }),
		leak: add({ body: cardText({ body: 'Write to jane.doe@corp.dk for the answer' }) }),
		swapped: add({ files: { [PATH]: b64(cardText()) } }),
		extra: add({ files: { [PATH]: '', 'README.md': '' } }),
		wrongCourse: add({ body: cardText({ course: '.*' }) }),
		shapeless: add({ body: 'here is my slop' }),
		drive: add({ body: '<!-- template -->', files: { 'README.md': '' } }),
		mixed: add({ body: 'x', files: { 'materials/cryptology/a.pdf': '', 'package.json': '' } }),
		lost: add({ body: 'x', files: { 'materials/nowhere/a.pdf': '' } })
	};
	await run();
	await run();
	expect(labels(original)).toEqual(['needs votes', 'slop']);
	for (const [why, p] of Object.entries(noisy)) {
		expect(p.labels.has('noise'), why).toBe(true);
		expect(p.labels.has('needs votes'), why).toBe(false);
		expect(p.comments, why).toHaveLength(1);
	}
	expect(noisy.copy.comments[0]).toContain('same card as #1');
	expect(noisy.leak.comments[0]).toContain('email address');
	expect(noisy.leak.comments[0]).not.toContain('jane');
	expect(noisy.swapped.comments[0]).toContain('different');
	expect(noisy.wrongCourse.comments[0]).not.toContain('.*');
});

test('noise goes away when fixed, unless a person set it; trusted always wins', async () => {
	const fixed = add({ body: cardText({ body: 'ok' }) });
	const flagged = add({ labels: new Map([['noise', 'owner']]) });
	const trusted = add({ body: cardText({ body: 'ok' }), labels: new Map([['trusted', 'owner'], ['noise', 'owner']]) });
	await run();
	expect(fixed.labels.has('noise')).toBe(true);
	fixed.body = cardText();
	fixed.files = { [PATH]: b64(fixed.body) };
	await run();
	expect(labels(fixed)).toEqual(['needs votes', 'slop']);
	expect(labels(flagged)).toEqual(['noise', 'slop']);
	expect(labels(trusted)).toEqual(['needs votes', 'slop', 'trusted']);
});

test('floods are noise from the 21st pull request of a day', async () => {
	for (let i = 0; i < 22; i++) add();
	const other = add({ author: 'bob' });
	// Claiming to be someone else does not get around the limit.
	const liar = add({
		body: '<!-- slop-material\nauthor: zoe\n-->\nNotes',
		files: { 'materials/cryptology/a.pdf': '' }
	});
	await run();
	expect(github.pulls.filter((p) => p.labels.has('noise')).map((p) => p.number)).toEqual([
		21,
		22,
		liar.number
	]);
	expect(other.labels.has('noise')).toBe(false);
});

test('merged cards keep a current verdict, and a dry run changes nothing', async () => {
	const merged = add({ state: 'MERGED' });
	for (const who of ['bob', 'eve', 'zoe']) github.react(merged.number, who, 'THUMBS_DOWN');
	await run(true);
	expect(labels(merged)).toEqual([]);
	await run();
	expect(labels(merged)).toEqual(['slop', 'unreadable']);
});
