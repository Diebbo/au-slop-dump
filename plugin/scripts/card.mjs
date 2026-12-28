// The slop card format, shared by the website and the Claude Code plugin.
// A card is Markdown that reads well on GitHub. The same text is the pull request's description and
// the file it adds.

export const KINDS = {
	notes: 'Notes or summary',
	solution: 'Exercise solution',
	explanation: 'Explanation',
	cheatsheet: 'Cheat sheet',
	exam: 'Exam practice',
	other: 'Other'
};

/** @typedef {keyof typeof KINDS} Kind */
/**
 * @typedef {object} Card
 * @property {string} course
 * @property {string} kind
 * @property {string} title
 * @property {string} prompt
 * @property {string} model
 * @property {string} body
 * @property {string} sourceUrl empty when there is no link
 * @property {string} [author] GitHub login, only written by the website, which posts on people's behalf
 */

const MAX_DESCRIPTION = 65_536; // GitHub's limit
export const LIMITS = { title: 140, prompt: 6_000, model: 60, body: 50_000, sourceUrl: 500 };

/** @param {unknown} v @returns {v is Kind} */
export const isKind = (v) => typeof v === 'string' && Object.hasOwn(KINDS, v);

// An invisible word joiner after "@" keeps chatbot text from notifying whoever owns that name on
// GitHub. Code is left alone, because GitHub ignores mentions there.
const JOINER = '\u2060';
/** @param {string} text */
const muteMentions = (text) =>
	text
		.split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/)
		.map((part, i) => (i % 2 ? part : part.replace(/@(?=\w)/g, '@' + JOINER)))
		.join('');
/** @param {string} text */
const unmute = (text) => text.replaceAll('@' + JOINER, '@');

/** @param {string} v */
const oneLine = (v) => v.replace(/\s+/g, ' ').replaceAll('--', '\u2013').trim();

/** @param {Card} card */
export function writeCard(card) {
	const meta = [
		`course: ${card.course}`,
		`kind: ${card.kind}`,
		`model: ${oneLine(card.model)}`,
		...(card.author ? [`author: ${card.author}`] : []),
		// "--" would end the comment early, and a link must survive exactly.
		...(card.sourceUrl ? [`source: ${card.sourceUrl.replaceAll('--', '%2D%2D')}`] : [])
	];
	const quoted = muteMentions(card.prompt)
		.split('\n')
		.map((line) => (line ? `> ${line}` : '>'))
		.join('\n');
	return `<!-- slop-card
${meta.join('\n')}
-->

# ${muteMentions(card.title.replace(/\s+/g, ' ').trim())}

## Asked

${quoted}

## Answered

${muteMentions(card.body)}
`;
}

const SHAPE =
	/^\s*<!-- slop-card\n([\s\S]*?)\n-->\s*\n# (.+)\n\s*## Asked\n\s*\n?((?:>.*\n)+)\s*## Answered\n([\s\S]+)$/;

/** @param {string} text @returns {Card | null} null when it is not a card */
export function parseCard(text) {
	const m = SHAPE.exec(text.replace(/\r\n/g, '\n'));
	if (!m) return null;
	/** @type {Record<string, string>} */
	const meta = {};
	for (const line of m[1].split('\n')) {
		const at = line.indexOf(':');
		if (at > 0) meta[line.slice(0, at).trim()] = line.slice(at + 1).trim();
	}
	return {
		course: meta.course ?? '',
		kind: meta.kind ?? '',
		model: meta.model ?? '',
		sourceUrl: meta.source ?? '',
		...(meta.author ? { author: meta.author } : {}),
		title: unmute(m[2]).trim(),
		prompt: unmute(m[3].replace(/^> ?/gm, '')).trim(),
		body: unmute(m[4]).trim()
	};
}

const PRIVATE = /** @type {[string, RegExp][]} */ ([
	['a GitHub token', /\b(?:gh[pousr]_\w{30,}|github_pat_\w{30,})/],
	['an API key', /\b(?:sk-[\w-]{20,}|AKIA[0-9A-Z]{16}|AIza[\w-]{30,}|xox[abprs]-[\w-]{10,})/],
	['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
	['a home folder path', /(?:\/home\/|\/Users\/|[A-Z]:\\Users\\)(?!user\b|you\b|alice\b|bob\b)[\w.-]+/],
	[
		'an email address',
		/\b[\w.+-]+@(?!(?:[\w-]+\.)*example\.\w+)(?:[\w-]+\.)+(?:com|org|net|dk|eu|io|edu|dev|me|it)\b/i
	]
]);

/** Things that should not become public by accident. @param {string} text @returns {string[]} */
export const findPrivate = (text) =>
	PRIVATE.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);

/**
 * @param {Card} card
 * @param {(course: string) => boolean} courseExists
 * @returns {Partial<Record<keyof Card, string>>}
 */
export function validateCard(card, courseExists) {
	/** @type {Partial<Record<keyof Card, string>>} */
	const errors = {};
	if (!courseExists(card.course)) errors.course = 'Pick the course this belongs to.';
	if (!isKind(card.kind)) errors.kind = 'Pick what kind of material this is.';
	if (!card.title) errors.title = 'Give it a title people can recognise.';
	if (!card.prompt) errors.prompt = 'Paste what you asked the AI.';
	if (!card.model) errors.model = 'Say which model or tool wrote it.';
	if (!card.body) errors.body = 'Paste what the AI answered.';
	if (card.sourceUrl) {
		const url = URL.canParse(card.sourceUrl) ? new URL(card.sourceUrl) : null;
		if (url?.protocol !== 'https:' || /\s/.test(card.sourceUrl)) {
			errors.sourceUrl = 'Use a full link starting with https://';
		}
	}
	for (const key of /** @type {(keyof typeof LIMITS)[]} */ (Object.keys(LIMITS))) {
		if (card[key].length > LIMITS[key]) {
			errors[key] = `Too long: ${card[key].length} characters, the limit is ${LIMITS[key]}.`;
		}
	}
	// Quoting the prompt and muting mentions add characters, so the finished text is measured too.
	if (!errors.body && !errors.prompt && writeCard(card).length > MAX_DESCRIPTION) {
		errors.body = 'Too long once formatted for GitHub. Shorten the answer or the question.';
	}
	for (const key of /** @type {const} */ (['title', 'prompt', 'body'])) {
		const found = findPrivate(card[key]);
		if (found.length && !errors[key]) {
			errors[key] = `This contains ${found.join(' and ')}. Remove it, because everything posted is public.`;
		}
	}
	return errors;
}

/** Where the card lives in the repository. @param {Card} card */
export function cardLocation(card) {
	const words = card.title
		.normalize('NFKD')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.slice(0, 50)
		.replace(/^-+|-+$/g, '');
	const slug = `${words || 'untitled'}-${crypto.randomUUID().slice(0, 6)}`;
	return { path: `slop/${card.course}/${slug}.md`, branch: `slop/${slug}` };
}
