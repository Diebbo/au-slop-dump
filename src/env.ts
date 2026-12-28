import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (fallback = '') => ({ schema: (value?: string) => value || fallback });

export const variables = defineEnvVars({
	SLOP_REPO: optional(),
	GITHUB_CLIENT_ID: optional(),
	GITHUB_CLIENT_SECRET: optional(),
	GITHUB_APP_PRIVATE_KEY: optional(),
	GITHUB_TOKEN: optional(),
	SESSION_SECRET: optional(),
	GITHUB_URL: optional('https://github.com'),
	GITHUB_API_URL: optional('https://api.github.com'),
	MATERIALS_DIR: optional('materials'),
	MATERIALS_ORG: optional()
});
