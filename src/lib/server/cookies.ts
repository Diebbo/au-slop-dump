import type { Cookies } from '@sveltejs/kit';
import { SORTING_COOKIE, type Sorting } from './sorting.ts';

export const cookieOptions = (url: URL, maxAge: number) => ({
	path: '/',
	httpOnly: true,
	sameSite: 'lax' as const,
	secure: url.protocol === 'https:',
	maxAge
});

export const YEAR = 60 * 60 * 24 * 365;

export const saveSorting = (cookies: Cookies, url: URL, sorting: Sorting) =>
	cookies.set(SORTING_COOKIE, JSON.stringify(sorting), cookieOptions(url, YEAR));
