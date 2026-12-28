// A small in-memory stand-in for the parts of GitHub this project uses. For demos and tests only.
import { createHash, createVerify, generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

export const FAKE_REPO = 'demo/slop';
const BOT = 'slop-app[bot]';

type Pull = {
	number: number;
	title: string;
	body: string;
	state: 'OPEN' | 'MERGED' | 'CLOSED';
	author: string;
	createdAt: string;
	files: Record<string, string>;
	reactions: Map<string, Set<string>>;
};

const sha = (v: unknown) => createHash('sha1').update(JSON.stringify(v)).digest('hex');
const idOf = (login: string) => parseInt(sha(login).slice(0, 8), 16);

/** Tokens look like "t-<login>". "demo/slop" belongs to "owner"; everyone else needs a fork. */
export async function startFakeGitHub(port = 0) {
	const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
	const pulls: Pull[] = [];
	const objects = new Map<string, any>();
	const refs = new Map<string, string>(); // "<repo>:<branch>" to commit
	const forks = new Map<string, number>(); // repo to how many more times it answers "not ready"
	const log: string[] = [];

	const put = (v: unknown) => {
		const id = sha(v);
		objects.set(id, v);
		return id;
	};
	const root = put({ tree: put({ files: {} }), parents: [] });
	refs.set(`${FAKE_REPO}:main`, root);

	function addPull(p: Omit<Pull, 'number' | 'reactions'>) {
		const pull = { ...p, number: pulls.length + 1, reactions: new Map() };
		pulls.push(pull);
		return pull;
	}
	const react = (n: number, login: string, content: string) => {
		const p = pulls[n - 1];
		if (!p.reactions.has(content)) p.reactions.set(content, new Set());
		p.reactions.get(content)!.add(login);
	};

	const CONTENTS = ['THUMBS_UP', 'THUMBS_DOWN', 'LAUGH', 'HEART'];
	const groups = (p: Pull, viewer: string) =>
		CONTENTS.map((content) => ({
			content,
			viewerHasReacted: !!p.reactions.get(content)?.has(viewer),
			reactors: { totalCount: p.reactions.get(content)?.size ?? 0 }
		}));

	function handle(method: string, path: string, auth: string, body: any): [number, unknown] {
		const token = auth.replace(/^Bearer /, '');
		const m = (pattern: RegExp) => pattern.exec(path);
		let x: RegExpExecArray | null;

		if (path === '/login/oauth/access_token') {
			return body.code?.startsWith('code-') && body.client_secret === 'secret'
				? [200, { access_token: `t-${body.code.slice(5)}` }]
				: [200, { error: 'bad_verification_code' }];
		}

		// The app proves itself with a signed token, then acts with an installation token.
		if (path === `/repos/${FAKE_REPO}/installation` || path === '/app/installations/9/access_tokens') {
			const [h, p, s] = token.split('.');
			const valid =
				s && createVerify('RSA-SHA256').update(`${h}.${p}`).verify(keys.publicKey, s, 'base64url');
			if (!valid) return [401, { message: 'A JSON web token could not be decoded' }];
			if (method === 'GET') return [200, { id: 9 }];
			return [201, { token: `t-${BOT}`, expires_at: new Date(Date.now() + 3.6e6).toISOString() }];
		}

		if (!token.startsWith('t-')) return [401, { message: 'Bad credentials' }];
		const me = token.slice(2);
		const canPush = (repo: string) => repo.split('/')[0] === me || (repo === FAKE_REPO && ['owner', BOT].includes(me));

		if (path === '/user') return [200, { id: idOf(me), login: me, avatar_url: null }];

		if (path === '/graphql') {
			const { query, variables: v } = body;
			if (/(add|remove)Reaction/.test(query)) {
				const pull = pulls[Number(v.subjectId.slice(3)) - 1];
				const adding = query.includes('addReaction');
				if (adding) react(pull.number, me, v.content);
				else pull.reactions.get(v.content)?.delete(me);
				const result = { reactionGroups: groups(pull, me) };
				return [200, { data: { [adding ? 'addReaction' : 'removeReaction']: result } }];
			}
			const size = Number(/first: (\d+)/.exec(query)![1]);
			const from = Number(v.after ?? 0);
			const list = pulls.filter((p) => p.state !== 'CLOSED').reverse();
			const nodes = list.slice(from, from + size).map((p) => ({
				id: `PR_${p.number}`,
				number: p.number,
				url: `https://github.com/${FAKE_REPO}/pull/${p.number}`,
				body: p.body,
				state: p.state,
				createdAt: p.createdAt,
				author: { __typename: p.author === BOT ? 'Bot' : 'User', login: p.author },
				reactionGroups: groups(p, me)
			}));
			const pageInfo = { hasNextPage: from + size < list.length, endCursor: String(from + size) };
			return [200, { data: { repository: { pullRequests: { pageInfo, nodes } } } }];
		}

		if (path === `/repos/${FAKE_REPO}/contents/src/config/teachings.json`) {
			const file = readFileSync(new URL('../src/config/teachings.json', import.meta.url));
			return [200, { content: file.toString('base64') }];
		}
		if (path === `/repos/${FAKE_REPO}/forks`) {
			const fork = `${me}/slop`;
			if (!forks.has(fork)) forks.set(fork, 1);
			return [202, { full_name: fork }];
		}
		if ((x = m(/^\/repos\/([^/]+\/[^/]+)\/merge-upstream$/))) {
			const wait = forks.get(x[1]) ?? 0;
			if (wait > 0) {
				forks.set(x[1], wait - 1);
				return [404, { message: 'Not Found' }];
			}
			refs.set(`${x[1]}:main`, refs.get(`${FAKE_REPO}:main`)!);
			return [200, {}];
		}
		if ((x = m(/^\/repos\/([^/]+\/[^/]+)$/))) {
			return [200, { default_branch: 'main', permissions: { push: canPush(x[1]) } }];
		}
		if ((x = m(/^\/repos\/([^/]+\/[^/]+)\/git\/ref\/heads\/(.+)$/))) {
			const commit = refs.get(`${x[1]}:${x[2]}`);
			return commit ? [200, { object: { sha: commit } }] : [404, { message: 'Not Found' }];
		}
		if ((x = m(/^\/repos\/([^/]+\/[^/]+)\/git\/(\w+)(?:\/(\w+))?$/))) {
			if (method === 'GET') return [200, { tree: { sha: objects.get(x[3])?.tree } }];
			if (!canPush(x[1])) return [404, { message: 'Not Found' }];
			if (x[2] === 'blobs') return [201, { sha: put({ base64: body.content }) }];
			if (x[2] === 'trees') {
				const files = { ...objects.get(body.base_tree).files };
				for (const t of body.tree) files[t.path] = objects.get(t.sha).base64;
				return [201, { sha: put({ files }) }];
			}
			if (x[2] === 'commits') {
				log.push(body.message);
				return [201, { sha: put({ tree: body.tree, parents: body.parents }) }];
			}
			refs.set(`${x[1]}:${body.ref.replace('refs/heads/', '')}`, body.sha);
			return [201, {}];
		}
		if (path === `/repos/${FAKE_REPO}/pulls`) {
			const [owner, branch] = body.head.split(':');
			const head = owner === 'demo' ? FAKE_REPO : `${owner}/slop`;
			const commit = refs.get(`${head}:${branch}`);
			if (!commit) return [422, { message: 'Validation Failed' }];
			const p = addPull({
				title: body.title,
				body: body.body,
				state: 'OPEN',
				author: me,
				createdAt: new Date().toISOString(),
				files: objects.get(objects.get(commit).tree).files
			});
			const url = `https://github.com/${FAKE_REPO}/pull/${p.number}`;
			return [201, { number: p.number, node_id: `PR_${p.number}`, html_url: url }];
		}
		if (method === 'PATCH' && (x = m(/^\/repos\/demo\/slop\/pulls\/(\d+)$/))) {
			const p = pulls[Number(x[1]) - 1];
			if (!canPush(FAKE_REPO) && p.author !== me) return [403, { message: 'Forbidden' }];
			p.state = 'CLOSED';
			return [200, {}];
		}
		return [404, { message: `Not Found: ${method} ${path}` }];
	}

	const server = createServer(async (req, res) => {
		const url = new URL(req.url!, 'http://x');
		// Stands in for GitHub's consent screen: approves at once, as "octo-student".
		if (url.pathname === '/login/oauth/authorize') {
			const back = new URL(url.searchParams.get('redirect_uri')!);
			back.searchParams.set('code', 'code-octo-student');
			back.searchParams.set('state', url.searchParams.get('state')!);
			res.writeHead(302, { location: back.href }).end();
			return;
		}
		const chunks: Buffer[] = [];
		for await (const c of req) chunks.push(c as Buffer);
		const raw = Buffer.concat(chunks).toString();
		const [status, data] = handle(req.method!, url.pathname, req.headers.authorization ?? '', raw && JSON.parse(raw));
		res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data));
	});
	await new Promise<void>((r) => server.listen(port, '127.0.0.1', r));
	const address = server.address() as { port: number };

	return {
		url: `http://127.0.0.1:${address.port}`,
		privateKey: keys.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
		pulls,
		log,
		addPull,
		react,
		close: () => {
			server.closeAllConnections();
			server.close();
		}
	};
}
export type FakeGitHub = Awaited<ReturnType<typeof startFakeGitHub>>;
