import { expect, test } from 'vitest';
import {
	cardLocation,
	findPrivate,
	LIMITS,
	parseCard,
	validateCard,
	writeCard
} from '../plugin/scripts/card.mjs';

const card = (over = {}) => ({
	course: 'cryptology',
	kind: 'notes',
	title: 'A title',
	prompt: 'Why?',
	model: 'Some model',
	body: 'Because.',
	sourceUrl: '',
	...over
});
const known = (c: string) => c === 'cryptology';

test('cards survive a round trip, even with awkward contents', () => {
	for (const c of [
		card(),
		card({ prompt: 'one\n\n## Answered\n\n> quoted\n-->\nlast', body: '## Answered\n\n-->\n\n# Title\n\n> x' }),
		card({ author: 'octo', sourceUrl: 'https://x.example/a--b?c=d' }),
		card({ title: 'Ask @someone', prompt: '@Override?', body: 'hi @bob\n\n```java\n@Override\n```\n`@x`' }),
		card({ body: '    indented\n\ttab'.trim() })
	]) {
		const back = parseCard(writeCard(c));
		expect({ ...back, sourceUrl: back?.sourceUrl.replaceAll('%2D', '-') }).toEqual(c);
		expect(parseCard(writeCard(c).replace(/\n/g, '\r\n'))).toEqual(back); // GitHub's web editor
	}
});

test('mentions are muted in text and untouched in code', () => {
	const text = writeCard(card({ body: 'thanks @bob\n\n```java\n@Override\n```' }));
	expect(text).not.toContain('@bob');
	expect(text).toContain('@Override');
});

test('ordinary pull requests are not cards', () => {
	for (const text of ['', 'Fix typo', '## Asked\n\n> x\n\n## Answered\n\ny']) {
		expect(parseCard(text)).toBeNull();
	}
});

test('validation covers every field and private details', () => {
	expect(validateCard(card(), known)).toEqual({});
	const bad = card({ course: 'nope', kind: 'toString', title: '', sourceUrl: 'javascript:alert(1)' });
	expect(Object.keys(validateCard(bad, known)).sort()).toEqual(['course', 'kind', 'sourceUrl', 'title']);
	expect(validateCard(card({ body: 'x'.repeat(LIMITS.body + 1) }), known).body).toContain('Too long');
	expect(validateCard(card({ prompt: 'mail me at jane.doe@corp.dk' }), known).prompt).toContain('email');

	expect(findPrivate(`ghp_${'a'.repeat(36)}`)).toEqual(['a GitHub token']);
	expect(findPrivate('open /home/jane/notes.txt')).toEqual(['a home folder path']);
	expect(findPrivate('-----BEGIN RSA PRIVATE KEY-----')).toEqual(['a private key']);
	expect(findPrivate('alice@example.com signs with sk, risk-free; @Override; /home/user/x')).toEqual([]);
});

test('the largest allowed card fits in a pull request description', () => {
	const big = card({
		title: 'x'.repeat(LIMITS.title),
		prompt: 'x\n'.repeat(LIMITS.prompt / 2),
		body: 'x'.repeat(LIMITS.body)
	});
	expect(validateCard(big, known)).toEqual({});
	expect(writeCard(big).length).toBeLessThanOrEqual(65_536);
	const mentions = card({ body: '@a'.repeat(LIMITS.body / 2) });
	expect(validateCard(mentions, known).body).toContain('Too long');
});

test('files land in the course folder under a safe name', () => {
	const { path, branch } = cardLocation(card({ title: '../../Æ evil: “Ünïcode”?' }));
	expect(path).toMatch(/^slop\/cryptology\/[a-z0-9-]+\.md$/);
	expect(branch).toMatch(/^slop\/[a-z0-9-]+$/);
});
