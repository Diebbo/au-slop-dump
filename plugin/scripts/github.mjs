// Minimal GitHub client, shared by the website and the Claude Code plugin. No dependencies.

export class GitHubError extends Error {
	/** @param {number} status @param {string} message */
	constructor(status, message) {
		super(message);
		this.status = status;
	}
}

/** @param {{ token: string, url?: string }} options */
export function client({ token, url = 'https://api.github.com' }) {
	/** @param {string} method @param {string} path @param {unknown} [body] @returns {Promise<any>} */
	async function rest(method, path, body) {
		const res = await fetch(url + path, {
			method,
			headers: {
				authorization: `Bearer ${token}`,
				accept: 'application/vnd.github+json',
				'user-agent': 'au-slop-dump',
				...(body === undefined ? {} : { 'content-type': 'application/json' })
			},
			body: body === undefined ? undefined : JSON.stringify(body),
			signal: AbortSignal.timeout(20_000)
		});
		const data = await res.json().catch(() => null);
		if (!res.ok) throw new GitHubError(res.status, data?.message ?? `GitHub answered ${res.status}`);
		return data;
	}

	/** @param {string} query @param {Record<string, unknown>} variables @returns {Promise<any>} */
	async function graphql(query, variables) {
		const { data, errors } = await rest('POST', '/graphql', { query, variables });
		if (errors?.length) {
			throw new GitHubError(errors[0].type === 'FORBIDDEN' ? 403 : 502, errors[0].message);
		}
		return data;
	}

	return { rest, graphql };
}

/** @typedef {ReturnType<typeof client>} Client */

/**
 * Finds somewhere this account can push: the repository itself, or a fork brought up to date.
 * @param {Client} gh @param {string} repo
 */
export async function pushTarget(gh, repo) {
	const upstream = await gh.rest('GET', `/repos/${repo}`);
	const base = upstream.default_branch;
	if (upstream.permissions?.push) return { base, headRepo: repo };

	// Returns the existing fork if there is one. New forks take a moment to become usable.
	const fork = await gh.rest('POST', `/repos/${repo}/forks`, { default_branch_only: true });
	for (let attempt = 0; ; attempt++) {
		try {
			await gh.rest('POST', `/repos/${fork.full_name}/merge-upstream`, { branch: base });
			return { base, headRepo: fork.full_name };
		} catch (e) {
			const status = e instanceof GitHubError ? e.status : 0;
			if (status === 409) {
				throw new GitHubError(
					409,
					`Your fork ${fork.full_name} has diverged. Reset its ${base} branch to match ${repo}, then try again.`
				);
			}
			if (status !== 404 || attempt >= 14) throw e;
			await new Promise((r) => setTimeout(r, 2000));
		}
	}
}

/**
 * Commits files to a new branch and opens a pull request.
 * @param {Client} gh
 * @param {{ repo: string, headRepo: string, base: string, branch: string, title: string, body: string,
 *   message: string, draft?: boolean, files: { path: string, base64: string }[] }} pr
 * @returns {Promise<{ number: number, node_id: string, html_url: string }>}
 */
export async function openPullRequest(gh, pr) {
	const git = `/repos/${pr.headRepo}/git`;
	const parent = (await gh.rest('GET', `${git}/ref/heads/${pr.base}`)).object.sha;
	const parentCommit = await gh.rest('GET', `${git}/commits/${parent}`);
	const tree = [];
	for (const { path, base64 } of pr.files) {
		const blob = await gh.rest('POST', `${git}/blobs`, { content: base64, encoding: 'base64' });
		tree.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
	}
	const newTree = await gh.rest('POST', `${git}/trees`, { base_tree: parentCommit.tree.sha, tree });
	const commit = await gh.rest('POST', `${git}/commits`, {
		message: pr.message,
		tree: newTree.sha,
		parents: [parent]
	});
	await gh.rest('POST', `${git}/refs`, { ref: `refs/heads/${pr.branch}`, sha: commit.sha });
	return gh.rest('POST', `/repos/${pr.repo}/pulls`, {
		title: pr.title,
		body: pr.body,
		base: pr.base,
		draft: pr.draft ?? false,
		head: `${pr.headRepo.split('/')[0]}:${pr.branch}`
	});
}
