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

export const MIN_VOTES = 3;
export type Verdict = 'unsorted' | 'useful' | 'unreadable' | 'split';

export function verdict(useful: number, unreadable: number): Verdict {
	const total = useful + unreadable;
	if (total < MIN_VOTES) return 'unsorted';
	const share = useful / total;
	return share >= 0.6 ? 'useful' : share <= 0.4 ? 'unreadable' : 'split';
}
