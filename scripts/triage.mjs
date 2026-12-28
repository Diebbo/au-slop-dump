// Sorts pull requests: labels what each one is, flags noise, and keeps slop cards in draft until they
// have enough votes to be ranked. Runs from .github/workflows/triage.yml.
//   node scripts/triage.mjs [--dry-run]
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseCard, validateCard } from '../plugin/scripts/card.mjs';
import { client } from '../plugin/scripts/github.mjs';
import { ownVotes, verdict } from '../plugin/scripts/votes.mjs';

/** @type {Record<string, { color: string, description: string }>} */
export const LABELS = {
	slop: { color: '7a3b94', description: 'An AI answer to vote on' },
	material: { color: '1c62a8', description: 'Course material made by people' },
	code: { color: '4c565e', description: 'Changes the website, the plugin or the configuration' },
	'needs votes': { color: 'f2b705', description: 'Vote with 👍 useful or 👎 unreadable' },
	useful: { color: '1c7440', description: 'Voted useful' },
	split: { color: 'a8500b', description: 'Voters disagree' },
	unreadable: { color: 'b93222', description: 'Voted unreadable' },
	noise: { color: '2b2f33', description: 'Fails the basic checks or was flagged by a maintainer. Hidden on the site' },
	trusted: { color: '0a7277', description: 'Checked by a maintainer: never flagged as noise' }
};
const TYPES = ['slop', 'material', 'code'];
const VERDICTS = ['needs votes', 'useful', 'split', 'unreadable'];

const DAY = 24 * 60 * 60 * 1000;
const MAX_PER_DAY = 20;
const COMMENT_MARK = '<!-- slop-triage -->';

/**
 * @typedef {object} Pull
 * @property {string} id
 * @property {number} number
 * @property {string} body
 * @property {string} state
 * @property {boolean} isDraft
 * @property {string} createdAt
 * @property {string} authorAssociation
 * @property {{ __typename: string, login: string } | null} author
 * @property {{ nodes: { name: string }[] }} labels
 * @property {{ totalCount: number, nodes: { path: string, changeType: string }[] } | null} files
 * @property {{ content: string, reactors: { totalCount: number } }[]} reactionGroups
 * @property {{ nodes: { content: string, user: { login: string } | null }[] }} reactions
 * @property {{ nodes: { label?: { name: string }, actor?: { __typename: string } | null }[] }} timelineItems
 */

/** @param {string} text */
const normal = (text) => text.replace(/\r\n/g, '\n').trim();

/**
 * The author line is only believed when the website itself opened the pull request.
 * @param {Pull} pull
 */
export function authorOf(pull) {
	const login = pull.author?.login ?? 'ghost';
	if (pull.author?.__typename !== 'Bot') return login;
	const material = /^<!-- slop-material\nauthor: (\S+)/.exec(normal(pull.body));
	return parseCard(pull.body)?.author ?? material?.[1] ?? login;
}

/** Votes by everyone except the author. @param {Pull} pull @param {string} author */
export function votesOn(pull, author) {
	/** @param {string} content */
	const count = (content) =>
		pull.reactionGroups.find((g) => g.content === content)?.reactors.totalCount ?? 0;
	const own = ownVotes(pull.reactions.nodes, author);
	return {
		useful: count('THUMBS_UP') - own.useful,
		unreadable: count('THUMBS_DOWN') - own.unreadable
	};
}

/**
 * Decides what a pull request is and what is wrong with it. Pure, so that it can be tested.
 * @param {Pull} pull
 * @param {{ courseExists: (id: string) => boolean, needed: number, fileText?: string | null,
 *   duplicateOf?: number, postsToday?: number }} context
 */
export function assess(pull, { courseExists, needed, fileText, duplicateOf, postsToday = 0 }) {
	const files = pull.files?.nodes ?? [];
	/** @param {string} dir */
	const inside = (dir) => files.filter((f) => f.path.startsWith(dir)).length;
	const type =
		/^<!-- slop-card\n/.test(normal(pull.body)) || inside('slop/')
			? 'slop'
			: inside('materials/')
				? 'material'
				: 'code';

	/** @type {string[]} */
	const problems = [];
	if (type === 'slop') {
		const card = parseCard(pull.body);
		if (!card) {
			problems.push('The description does not follow the card format.');
		} else {
			problems.push(...Object.values(validateCard(card, courseExists)));
			if (card.body && card.body.length < 20) problems.push('The answer is nearly empty.');
			const [file] = files;
			const place = /^slop\/([a-z0-9-]+)\/[\w-]+\.md$/.exec(file?.path ?? '');
			if (
				pull.files?.totalCount !== 1 ||
				file.changeType !== 'ADDED' ||
				place?.[1] !== card.course
			) {
				problems.push('A card adds exactly one new file, in the slop folder of its course.');
			} else if (typeof fileText === 'string' && normal(fileText) !== normal(pull.body)) {
				// Otherwise people could vote on one text while another gets merged.
				problems.push('The description and the file are different.');
			}
		}
		if (duplicateOf) problems.push(`This is the same card as #${duplicateOf}.`);
	} else if (type === 'material') {
		if (inside('materials/') < files.length || (pull.files?.totalCount ?? 0) > files.length) {
			problems.push('Material and other changes belong in separate pull requests.');
		}
		const lost = files.some(
			({ path }) =>
				path.startsWith('materials/') &&
				path !== 'materials/README.md' &&
				!courseExists(path.split('/')[1])
		);
		if (lost) {
			problems.push('Files go in materials/<course>/, with a course id from src/config/teachings.json.');
		}
	} else {
		if (!files.length) problems.push('Nothing is changed.');
		if (!normal(pull.body.replace(/<!--[\s\S]*?-->/g, ''))) {
			problems.push('Describe what this changes and why.');
		}
	}
	if (postsToday > MAX_PER_DAY) problems.push(`More than ${MAX_PER_DAY} pull requests in 24 hours.`);

	const has = new Set(pull.labels.nodes.map((l) => l.name));
	const maintainer = ['OWNER', 'MEMBER', 'COLLABORATOR'].includes(pull.authorAssociation);
	// Maintainers' own code needs no gatekeeping. Their cards are checked like everyone else's.
	const exempt = has.has('trusted') || (type === 'code' && maintainer);
	const lastFlag = pull.timelineItems.nodes.filter((e) => e.label?.name === 'noise').at(-1);
	const flaggedByHand = has.has('noise') && !!lastFlag && lastFlag.actor?.__typename !== 'Bot';
	const noise = !has.has('trusted') && (flaggedByHand || (!exempt && problems.length > 0));

	const { useful, unreadable } = votesOn(pull, authorOf(pull));
	const want = new Set([type]);
	if (type === 'slop' && !noise) {
		const v = verdict(useful, unreadable, needed);
		want.add(v === 'unsorted' ? 'needs votes' : v);
	}
	if (noise) want.add('noise');

	return {
		type,
		noise,
		problems: exempt ? [] : problems,
		add: [...want].filter((l) => !has.has(l)),
		remove: [...TYPES, ...VERDICTS, 'noise'].filter((l) => has.has(l) && !want.has(l)),
		// Only cards wait for votes. Material and code are reviewed, not ranked.
		draft: type === 'slop' && pull.state === 'OPEN' ? noise || useful + unreadable < needed : null
	};
}

const QUERY = `
query ($owner: String!, $name: String!, $after: String) {
	repository(owner: $owner, name: $name) {
		pullRequests(first: 25, after: $after, states: [OPEN, MERGED],
			orderBy: { field: CREATED_AT, direction: ASC }) {
			pageInfo { hasNextPage endCursor }
			nodes {
				id number body state isDraft createdAt authorAssociation
				author { __typename login }
				labels(first: 30) { nodes { name } }
				files(first: 100) { totalCount nodes { path changeType } }
				reactionGroups { content reactors { totalCount } }
				reactions(first: 100) { nodes { content user { login } } }
				timelineItems(itemTypes: [LABELED_EVENT], last: 50) {
					nodes { ... on LabeledEvent { label { name } actor { __typename } } }
				}
			}
		}
	}
}`;
const DRAFT = {
	ready: `mutation ($id: ID!) { markPullRequestReadyForReview(input: { pullRequestId: $id }) { clientMutationId } }`,
	draft: `mutation ($id: ID!) { convertPullRequestToDraft(input: { pullRequestId: $id }) { clientMutationId } }`
};
export const QUERIES = [QUERY, DRAFT.ready, DRAFT.draft];

/**
 * @param {{ repo: string, token: string, apiUrl?: string, needed: number,
 *   courseExists: (id: string) => boolean, dryRun?: boolean, log?: (line: string) => void }} options
 */
export async function triage({ repo, token, apiUrl, needed, courseExists, dryRun = false, log = console.log }) {
	const gh = client({ token, url: apiUrl });
	const [owner, name] = repo.split('/');
	/** @type {Pull[]} */
	const pulls = [];
	for (let after = null; ; ) {
		/** @type {{ nodes: Pull[], pageInfo: { hasNextPage: boolean, endCursor: any } }} */
		const page = (await gh.graphql(QUERY, { owner, name, after })).repository.pullRequests;
		pulls.push(...page.nodes);
		if (!page.pageInfo.hasNextPage) break;
		after = page.pageInfo.endCursor;
	}

	if (!dryRun) {
		const existing = new Set((await gh.rest('GET', `/repos/${repo}/labels?per_page=100`)).map((/** @type {{ name: string }} */ l) => l.name));
		for (const [label, look] of Object.entries(LABELS)) {
			if (!existing.has(label)) await gh.rest('POST', `/repos/${repo}/labels`, { name: label, ...look });
		}
	}

	// The committed text of each open card, fetched many at a time.
	const cards = pulls.filter((p) => p.state === 'OPEN' && p.files?.nodes.length === 1 && parseCard(p.body));
	/** @type {Map<number, string | null>} */
	const texts = new Map();
	for (let i = 0; i < cards.length; i += 40) {
		const batch = cards.slice(i, i + 40);
		const fields = batch.map(
			(p) => `p${p.number}: object(expression: ${JSON.stringify(`refs/pull/${p.number}/head:${p.files?.nodes[0].path}`)}) { ... on Blob { text } }`
		);
		const query = `query ($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { ${fields.join('\n')} } }`;
		const { repository } = await gh.graphql(query, { owner, name });
		for (const p of batch) texts.set(p.number, repository[`p${p.number}`]?.text ?? null);
	}

	/** @type {Map<string, number>} */
	const seen = new Map();
	/** @type {Map<string, number[]>} */
	const byAuthor = new Map();
	for (const pull of pulls) {
		const card = parseCard(pull.body);
		const key = card && JSON.stringify([card.prompt, card.body]);
		const duplicateOf = key ? seen.get(key) : undefined;
		if (key && !duplicateOf) seen.set(key, pull.number);

		const author = authorOf(pull).toLowerCase();
		const at = Date.parse(pull.createdAt);
		const times = [...(byAuthor.get(author) ?? []), at].filter((t) => t > at - DAY);
		byAuthor.set(author, times);

		const result = assess(pull, {
			courseExists,
			needed,
			fileText: texts.get(pull.number),
			duplicateOf,
			postsToday: times.length
		});
		const toggle = result.draft !== null && result.draft !== pull.isDraft;
		if (!result.add.length && !result.remove.length && !toggle) continue;

		log(
			`#${pull.number} ${result.type}${result.noise ? ' (noise)' : ''}:` +
				`${result.add.map((l) => ` +${l}`).join('')}${result.remove.map((l) => ` -${l}`).join('')}` +
				`${toggle ? (result.draft ? ' to draft' : ' ready for the ranking') : ''}` +
				`${result.problems.map((p) => `\n   ${p}`).join('')}`
		);
		if (dryRun) continue;

		try {
			if (result.add.length) await gh.rest('POST', `/repos/${repo}/issues/${pull.number}/labels`, { labels: result.add });
			for (const l of result.remove) {
				await gh.rest('DELETE', `/repos/${repo}/issues/${pull.number}/labels/${encodeURIComponent(l)}`);
			}
			if (toggle) await gh.graphql(result.draft ? DRAFT.draft : DRAFT.ready, { id: pull.id });
			if (result.add.includes('noise') && result.problems.length) {
				await gh.rest('POST', `/repos/${repo}/issues/${pull.number}/comments`, {
					body: `${COMMENT_MARK}\nThis pull request is marked as **noise** and hidden on the site, because:\n\n${result.problems.map((p) => `- ${p}`).join('\n')}\n\nEdit it to fix this and the label goes away by itself. If the check is wrong, a maintainer can add the \`trusted\` label.`
				});
			}
		} catch (e) {
			// One stubborn pull request must not hold up the others.
			process.exitCode = 1;
			console.error(`#${pull.number}: ${e instanceof Error ? e.message : e}`);
		}
	}
	return pulls.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	/** @param {string} path */
	const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
	const config = json('../plugin/config.json');
	const courses = new Set(json('../src/config/teachings.json').map((/** @type {{ url: string }} */ t) => t.url));
	const token = process.env.GITHUB_TOKEN;
	if (!token) throw new Error('Set GITHUB_TOKEN');
	const count = await triage({
		repo: process.env.GITHUB_REPOSITORY || config.repo,
		token,
		apiUrl: process.env.GITHUB_API_URL,
		needed: config.votesToRank,
		courseExists: (id) => courses.has(id),
		dryRun: process.argv.includes('--dry-run')
	});
	console.log(`Looked at ${count} pull requests.`);
}
