// npm run demo: the site with invented entries and no GitHub account. Nothing leaves this computer.
import { spawn } from 'node:child_process';
import { addDemoEntries } from './demo-entries.ts';
import { FAKE_REPO, startFakeGitHub } from './fake-github.ts';

const github = await startFakeGitHub();
addDemoEntries(github);
const vite = spawn(
	process.execPath,
	['node_modules/vite/bin/vite.js', 'dev', ...process.argv.slice(2)],
	{
		stdio: 'inherit',
		env: {
			...process.env,
			SLOP_REPO: FAKE_REPO,
			GITHUB_API_URL: github.url,
			GITHUB_TOKEN: 't-owner',
			GITHUB_CLIENT_ID: '',
			GITHUB_APP_PRIVATE_KEY: ''
		}
	}
);
vite.on('exit', (code) => process.exit(code ?? 0));
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => vite.kill(signal));
