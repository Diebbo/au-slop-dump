import { createSign } from 'node:crypto';
import {
	cardLocation,
	isKind,
	parseCard,
	writeCard,
	type Card
} from '../../../plugin/scripts/card.mjs';
import { client, GitHubError, openPullRequest } from '../../../plugin/scripts/github.mjs';
import { ownVotes } from '../../../plugin/scripts/votes.mjs';
import { isAuthor, isRanked, type Slop, type Votes, type VoteValue } from './slop.ts';

export { GitHubError };

const LIST_TTL = 60_000;
const VOTES_TTL = 60_000;
const DAY = 24 * 60 * 60 * 1000;
const MAX_PAGES = 60;
export const DAILY_POSTS = 20;

// A thumbs up means useful, a thumbs down unreadable. Other emoji are welcome but do not count.
const EMOJI = { 1: 'THUMBS_UP', [-1]: 'THUMBS_DOWN' } as const;

const GROUPS = 'reactionGroups { content viewerHasReacted reactors { totalCount } }';
const PULLS = (first: number, fields: string) => `
query ($owner: String!, $name: String!, $after: String) {
	repository(owner: $owner, name: $name) {
		pullRequests(first: ${first}, after: $after, states: [OPEN, MERGED],
			orderBy: { field: CREATED_AT, direction: DESC }) {
			pageInfo { hasNextPage endCursor }
			nodes { number ${fields} }
		}
	}
}`;
const LIST = PULLS(
	50,
	`id url body state isDraft createdAt author { __typename login } labels(first: 30) { nodes { name } }
	reactions(first: 100) { nodes { content user { login } } } ${GROUPS}`
);
const MINE = PULLS(100, 'reactionGroups { content viewerHasReacted }');
const REACT = (verb: 'add' | 'remove') => `
mutation ($subjectId: ID!, $content: ReactionContent!) {
	${verb}Reaction(input: { subjectId: $subjectId, content: $content }) { ${GROUPS} }
}`;
const READY = `
mutation ($id: ID!) {
	markPullRequestReadyForReview(input: { pullRequestId: $id }) { clientMutationId }
}`;
export const QUERIES = [LIST, MINE, REACT('add'), REACT('remove'), READY];

type Group = { content: string; viewerHasReacted: boolean; reactors?: { totalCount: number } };
type Pull = {
	id: string;
	number: number;
	url: string;
	body: string;
	state: 'OPEN' | 'MERGED';
	isDraft: boolean;
	labels: { nodes: { name: string }[] };
	reactions: { nodes: { content: string; user: { login: string } | null }[] };
	createdAt: string;
	author: { __typename: string; login: string } | null;
	reactionGroups: Group[] | null;
};

const count = (groups: Group[] | null, content: string) =>
	groups?.find((g) => g.content === content)?.reactors?.totalCount ?? 0;

const MATERIAL = /^<!-- slop-material\nauthor: (\S+)\n-->/;

export type HubOptions = {
	repo: string;
	apiUrl: string;
	/** A personal token, or the GitHub App credentials that replace it in production. */
	token?: string;
	app?: { clientId: string; privateKey: string };
	courseExists: (course: string) => boolean;
};

export type Poster = { id: number; login: string };
export type Upload = { name: string; base64: string };
type Snapshot = { cards: Slop[]; posts: { author: string; at: number }[] };

/** Everything the site stores lives in one repository: cards are pull requests, votes are reactions. */
export function createHub(options: HubOptions) {
	const { repo, apiUrl, courseExists } = options;
	const [owner, name] = repo.split('/');

	let appToken: { token: string; until: number } | null = null;

	async function serverToken(): Promise<string> {
		if (!options.app) {
			if (options.token) return options.token;
			throw new GitHubError(503, 'No GitHub credentials configured');
		}
		if (appToken && appToken.until > Date.now()) return appToken.token;
		const now = Math.floor(Date.now() / 1000);
		const part = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
		const head = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iat: now - 60, exp: now + 540, iss: options.app.clientId })}`;
		const signature = createSign('RSA-SHA256')
			.update(head)
			.sign(options.app.privateKey.replaceAll('\\n', '\n'), 'base64url');
		const gh = client({ token: `${head}.${signature}`, url: apiUrl });
		const { id } = await gh.rest('GET', `/repos/${repo}/installation`);
		const res = await gh.rest('POST', `/app/installations/${id}/access_tokens`, {});
		appToken = { token: res.token, until: Date.parse(res.expires_at) - 5 * 60_000 };
		return appToken.token;
	}

	const asServer = async () => client({ token: await serverToken(), url: apiUrl });
	const as = (token: string) => client({ token, url: apiUrl });

	async function pages<T>(gh: ReturnType<typeof client>, query: string): Promise<T[]> {
		const nodes: T[] = [];
		let after: string | null = null;
		for (let i = 0; i < MAX_PAGES; i++) {
			const data = await gh.graphql(query, { owner, name, after });
			if (!data.repository) throw new GitHubError(404, `Repository ${repo} was not found`);
			const { pageInfo, nodes: page } = data.repository.pullRequests;
			nodes.push(...page);
			if (!pageInfo.hasNextPage) break;
			after = pageInfo.endCursor;
		}
		return nodes;
	}

	function toSlop(pull: Pull): Slop | null {
		const card = parseCard(pull.body);
		if (!card || !courseExists(card.course) || !isKind(card.kind)) return null;
		// Set by the triage workflow or by a maintainer.
		if (pull.labels.nodes.some((l) => l.name === 'noise')) return null;
		const byBot = pull.author?.__typename === 'Bot';
		// The author line is only believed when the website itself opened the pull request.
		const author = (byBot && card.author) || pull.author?.login || 'ghost';
		const own = ownVotes(pull.reactions.nodes, author);
		return {
			id: pull.number,
			nodeId: pull.id,
			url: pull.url,
			author,
			byBot,
			merged: pull.state === 'MERGED',
			draft: pull.isDraft,
			own,
			course: card.course,
			kind: card.kind,
			title: card.title,
			prompt: card.prompt,
			model: card.model,
			body: card.body,
			sourceUrl: /^https:\/\//.test(card.sourceUrl) ? card.sourceUrl : null,
			createdAt: Date.parse(pull.createdAt),
			useful: count(pull.reactionGroups, 'THUMBS_UP') - own.useful,
			unreadable: count(pull.reactionGroups, 'THUMBS_DOWN') - own.unreadable
		};
	}

	let snapshot: { value: Snapshot; until: number } | null = null;
	let loading: Promise<Snapshot> | null = null;

	async function fetchSnapshot(): Promise<Snapshot> {
		const pulls = await pages<Pull>(await asServer(), LIST);
		const cards = pulls.map(toSlop).filter((s) => s !== null);
		const materials = pulls.flatMap((p) => {
			const author = MATERIAL.exec(p.body.replace(/\r\n/g, '\n'))?.[1];
			return author ? [{ author, at: Date.parse(p.createdAt) }] : [];
		});
		const posts = [...materials, ...cards.map((c) => ({ author: c.author, at: c.createdAt }))];
		return { cards, posts };
	}

	/** Cached for a minute. While GitHub is unreachable the last known state is served instead. */
	async function load(): Promise<Snapshot> {
		if (snapshot && snapshot.until > Date.now()) return snapshot.value;
		loading ??= fetchSnapshot().finally(() => (loading = null));
		try {
			const value = await loading;
			snapshot = { value, until: Date.now() + LIST_TTL };
			return value;
		} catch (e) {
			if (!snapshot) throw e;
			console.error('GitHub is unreachable, serving the last known entries:', e);
			snapshot.until = Date.now() + 10_000;
			return snapshot.value;
		}
	}

	const voteCache = new Map<number, { votes: Votes; until: number }>();

	async function votesOf(user: Poster & { token: string }): Promise<Votes> {
		const hit = voteCache.get(user.id);
		if (hit && hit.until > Date.now()) return hit.votes;
		const pulls = await pages<Pick<Pull, 'number' | 'reactionGroups'>>(as(user.token), MINE);
		const votes: Votes = new Map();
		for (const p of pulls) {
			const has = (content: string) =>
				p.reactionGroups?.some((g) => g.content === content && g.viewerHasReacted);
			if (has(EMOJI[1])) votes.set(p.number, 1);
			else if (has(EMOJI[-1])) votes.set(p.number, -1);
		}
		if (voteCache.size > 1000) voteCache.clear();
		voteCache.set(user.id, { votes, until: Date.now() + VOTES_TTL });
		return votes;
	}

	async function find(id: number): Promise<Slop | null> {
		return (await load()).cards.find((s) => s.id === id) ?? null;
	}

	/** Puts the person's own reaction on the pull request. `null` takes it back. */
	async function vote(user: Poster & { token: string }, id: number, value: VoteValue | null) {
		const slop = await find(id);
		if (!slop) throw new GitHubError(404, 'This entry has been removed.');
		if (isAuthor(slop, user.login)) {
			throw new GitHubError(403, 'You cannot vote on your own entry.');
		}
		const votes = await votesOf(user);
		const before = votes.get(id) ?? null;
		if (before !== value) {
			const gh = as(user.token);
			let groups: Group[] = [];
			if (value !== null) {
				const v = { subjectId: slop.nodeId, content: EMOJI[value] };
				groups = (await gh.graphql(REACT('add'), v)).addReaction.reactionGroups;
			}
			if (before !== null) {
				const v = { subjectId: slop.nodeId, content: EMOJI[before] };
				groups = (await gh.graphql(REACT('remove'), v)).removeReaction.reactionGroups;
			}
			slop.useful = count(groups, 'THUMBS_UP') - slop.own.useful;
			slop.unreadable = count(groups, 'THUMBS_DOWN') - slop.own.unreadable;
			if (value === null) votes.delete(id);
			else votes.set(id, value);
			if (slop.draft && isRanked(slop)) {
				slop.draft = false;
				// The vote itself is safe by now. If this fails, the triage workflow catches up.
				await asServer()
					.then((server) => server.graphql(READY, { id: slop.nodeId }))
					.catch((e) => console.error(`#${id} could not leave draft:`, e.message));
			}
		}
		return { useful: slop.useful, unreadable: slop.unreadable };
	}

	async function open(
		by: Poster,
		pr: { branch: string; title: string; body: string; message: string; draft?: boolean; files: { path: string; base64: string }[] }
	) {
		const { posts } = await load();
		const mine = (p: { author: string }) => p.author.toLowerCase() === by.login.toLowerCase();
		if (posts.filter((p) => mine(p) && p.at > Date.now() - DAY).length >= DAILY_POSTS) {
			throw new GitHubError(
				429,
				`You have posted ${DAILY_POSTS} times in the last 24 hours, which is the limit. Try again tomorrow.`
			);
		}
		const gh = await asServer();
		const { default_branch } = await gh.rest('GET', `/repos/${repo}`);
		const opened = await openPullRequest(gh, {
			...pr,
			repo,
			headRepo: repo,
			base: default_branch,
			message: `${pr.message}\n\nCo-authored-by: ${by.login} <${by.id}+${by.login}@users.noreply.github.com>`
		});
		posts.push({ author: by.login, at: Date.now() });
		return opened;
	}

	async function post(by: Poster, card: Card): Promise<number> {
		const text = writeCard({ ...card, author: by.login });
		const { path, branch } = cardLocation(card);
		const opened = await open(by, {
			branch,
			title: card.title,
			draft: true, // until it has enough votes to be ranked
			body: text,
			message: `Add ${path}`,
			files: [{ path, base64: Buffer.from(text).toString('base64') }]
		});
		// Shown right away, without waiting for the next refresh.
		const slop = toSlop({
			id: opened.node_id,
			number: opened.number,
			url: opened.html_url,
			body: text,
			state: 'OPEN',
			isDraft: true,
			labels: { nodes: [] },
			reactions: { nodes: [] },
			createdAt: new Date().toISOString(),
			author: { __typename: 'Bot', login: by.login },
			reactionGroups: []
		});
		if (slop) (await load()).cards.unshift(slop);
		return opened.number;
	}

	async function addMaterial(
		by: Poster,
		{ course, courseName, folder, note, files }: { course: string; courseName: string; folder: string; note: string; files: Upload[] }
	): Promise<string> {
		const root = ['materials', course, folder].filter(Boolean).join('/');
		const paths = files.map((f) => `${root}/${f.name}`);
		const opened = await open(by, {
			branch: `material/${course.slice(0, 40)}-${crypto.randomUUID().slice(0, 6)}`,
			title: `Add material to ${courseName}`,
			body: `<!-- slop-material\nauthor: ${by.login}\n-->\n\n${note ? `${note.replace(/@(?=\w)/g, '@\u2060')}\n\n` : ''}${paths.map((p) => `- \`${p}\``).join('\n')}\n\nSent by ${by.login} through the website.\n`,
			message: `Add material to ${course}`,
			files: files.map((f, i) => ({ path: paths[i], base64: f.base64 }))
		});
		return opened.html_url;
	}

	/** Closes a pull request that has not been merged, at its author's request. */
	async function withdraw(user: Poster & { token: string }, id: number): Promise<Slop> {
		const slop = await find(id);
		if (!slop) throw new GitHubError(404, 'This entry is already gone.');
		if (!isAuthor(slop, user.login)) {
			throw new GitHubError(403, 'Only the person who posted this can withdraw it.');
		}
		if (slop.merged) throw new GitHubError(409, 'This entry has already been merged.');
		const gh = slop.byBot ? await asServer() : as(user.token);
		await gh.rest('PATCH', `/repos/${repo}/pulls/${id}`, { state: 'closed' });
		const { cards } = await load();
		const at = cards.findIndex((s) => s.id === id);
		if (at >= 0) cards.splice(at, 1);
		return slop;
	}

	return { all: async () => (await load()).cards, find, votesOf, vote, post, addMaterial, withdraw };
}
export type Hub = ReturnType<typeof createHub>;
