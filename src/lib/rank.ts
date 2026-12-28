import config from '../../plugin/config.json' with { type: 'json' };
import { verdict as judge, type Verdict } from '../../plugin/scripts/votes.mjs';

export type { Verdict };

/**
 * Lower bound of the 95% Wilson interval for a proportion. Ranking by this rather than by the raw
 * share keeps a single lucky vote (1 of 1) from beating a well-tested entry (45 of 50).
 */
export function wilson(positive: number, total: number): number {
	if (total === 0) return 0;
	const z = 1.96;
	const p = positive / total;
	const z2 = z * z;
	return (
		(p + z2 / (2 * total) - z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total)) /
		(1 + z2 / total)
	);
}

/** A card stays a draft, outside the ranking, until this many people have voted. */
export const VOTES_TO_RANK = config.votesToRank;

export const verdict = (useful: number, unreadable: number): Verdict =>
	judge(useful, unreadable, VOTES_TO_RANK);
