import { KINDS as ALL, type Kind } from '../../plugin/scripts/card.mjs';

export type { Kind };
export { isKind } from '../../plugin/scripts/card.mjs';
export const KINDS: Record<Kind, string> = ALL;

export const SORTS = {
	top: 'Most useful',
	unreadable: 'Most unreadable',
	new: 'Newest',
	waiting: 'Waiting for votes'
} as const;
export type Sort = keyof typeof SORTS;
export const isSort = (v: unknown): v is Sort => typeof v === 'string' && Object.hasOwn(SORTS, v);
