import type { Prefs } from '#lib/prefs.ts';
import type { User } from '#lib/server/session.ts';
import type { Sorting } from '#lib/server/sorting.ts';

declare global {
	namespace App {
		interface Locals {
			user: User | null;
			prefs: Prefs;
			sorting: Sorting;
		}
	}
}

export {};
