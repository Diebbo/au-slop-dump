// Usage: node post.mjs courses            list course ids
//        node post.mjs <card.md>          open a pull request with the card
//        node post.mjs --check <card.md>  validate only
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { cardLocation, KINDS, parseCard, validateCard, writeCard } from './card.mjs';
import { client, openPullRequest, pushTarget } from './github.mjs';

/** @param {string} message @returns {never} */
function stop(message) {
	console.error(message);
	process.exit(1);
}

function token() {
	if (process.env.SLOP_GITHUB_TOKEN) return process.env.SLOP_GITHUB_TOKEN;
	try {
		// The host is explicit so that a company GitHub login is never used by mistake.
		const args = ['auth', 'token', '--hostname', 'github.com'];
		return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
	} catch {
		return stop(
			'Not signed in to github.com. Install the GitHub CLI and run: gh auth login --hostname github.com'
		);
	}
}

async function main() {
	const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
	const repo = process.env.SLOP_REPO || config.repo;
	if (!repo) stop('No repository configured. Set "repo" to "owner/name" in plugin/config.json.');

	const args = process.argv.slice(2);
	const check = args[0] === '--check';
	const target = args[check ? 1 : 0];
	if (!target) stop('Say which card to post, or "courses" to list the course ids.');

	const gh = client({ token: token(), url: process.env.GITHUB_API_URL });
	const file = await gh.rest('GET', `/repos/${repo}/contents/src/config/teachings.json`);
	/** @type {{ name: string, url: string }[]} */
	const courses = JSON.parse(Buffer.from(file.content, 'base64').toString('utf8'));

	if (target === 'courses') {
		for (const c of courses) console.log(`${c.url}\t${c.name}`);
		return;
	}

	const card = parseCard(readFileSync(target, 'utf8'));
	if (!card) stop('This file does not follow the card format.');
	delete card.author; // the pull request already says who posted it
	const problems = Object.entries(validateCard(card, (id) => courses.some((c) => c.url === id)));
	if (problems.length) {
		stop(
			`Not posted.\n${problems.map(([field, text]) => `- ${field}: ${text}`).join('\n')}\n` +
				`Kinds: ${Object.keys(KINDS).join(', ')}. Course ids: run this script with "courses".`
		);
	}
	if (check) {
		console.log('The card is valid. Nothing was posted.');
		return;
	}

	const text = writeCard(card);
	const { path, branch } = cardLocation(card);
	const pr = await openPullRequest(gh, {
		repo,
		...(await pushTarget(gh, repo)),
		branch,
		draft: true, // until it has enough votes to be ranked
		title: card.title,
		body: text,
		message: `Add ${path}`,
		files: [{ path, base64: Buffer.from(text).toString('base64') }]
	});
	console.log(`Posted as a draft: ${pr.html_url}`);
	console.log(`It joins the ranking after ${config.votesToRank} votes.`);
}

main().catch((e) => stop(`GitHub refused: ${e.message}`));
