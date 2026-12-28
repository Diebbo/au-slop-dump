import { DEGREES } from './catalog.ts';

export const THEMES = ['system', 'light', 'dark'] as const;
export type Prefs = { theme: (typeof THEMES)[number]; newTab: boolean; degree: string | null };
export const PREFS_COOKIE = 'prefs';

/** Reads preferences from untrusted input, falling back to defaults field by field. */
export function parsePrefs(raw: string | undefined): Prefs {
	let v: Record<string, unknown> = {};
	try {
		v = Object(JSON.parse(raw ?? '{}'));
	} catch {
		// A corrupt cookie just means default preferences.
	}
	return {
		theme: THEMES.find((t) => t === v.theme) ?? 'system',
		newTab: v.newTab === true,
		degree: DEGREES.find((d) => d.id === v.degree)?.id ?? null
	};
}
