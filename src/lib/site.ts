import config from '../../plugin/config.json' with { type: 'json' };

/**
 * True in the read-only copy for GitHub Pages (`npm run build:pages`). Pages only serves files, so
 * nobody can sign in there, and everything that needs an account links to GitHub instead.
 */
export const STATIC = __STATIC__;

/** An address on this site. GitHub Pages serves the site from a subfolder. */
export const to = (path: string) => __BASE__ + path;

const REPO_URL = `https://github.com/${config.repo}`;
export const ADD_SLOP_URL = `${REPO_URL}#post-from-claude-code`;
export const ADD_MATERIAL_URL = `${REPO_URL}/tree/main/materials#readme`;
export const rawOnGitHub = (path: string) => `${REPO_URL}/raw/main/materials/${path}`;

export const addSlop = (course?: string | null) =>
	STATIC ? ADD_SLOP_URL : to(`/slop/new${course ? `?course=${course}` : ''}`);
/** Where to go to vote. The read-only copy lists the cards, and each one links to its pull request. */
export const voteUrl = STATIC ? to('/slop?sort=waiting') : to('/vote');
