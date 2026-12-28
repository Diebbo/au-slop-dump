// How reactions are counted and judged, shared by the website and the triage workflow.

/** @typedef {'unsorted' | 'useful' | 'unreadable' | 'split'} Verdict */

/** @param {number} useful @param {number} unreadable @param {number} needed @returns {Verdict} */
export function verdict(useful, unreadable, needed) {
	const total = useful + unreadable;
	if (total < needed) return 'unsorted';
	const share = useful / total;
	return share >= 0.6 ? 'useful' : share <= 0.4 ? 'unreadable' : 'split';
}

/**
 * The author's own reactions, which GitHub allows but which do not count here.
 * @param {{ content: string, user: { login: string } | null }[]} reactions
 * @param {string} author
 */
export function ownVotes(reactions, author) {
	/** @param {string} content */
	const has = (content) =>
		Number(
			reactions.some(
				(r) => r.content === content && r.user?.login.toLowerCase() === author.toLowerCase()
			)
		);
	return { useful: has('THUMBS_UP'), unreadable: has('THUMBS_DOWN') };
}
