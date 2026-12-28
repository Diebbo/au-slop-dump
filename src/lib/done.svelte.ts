import { browser } from '$app/env';

/** Files ticked off as studied. Kept in this browser only, like dynamik's to-do list. */
const KEY = 'done-files';

function read(): Record<string, true> {
	if (!browser) return {};
	try {
		return Object(JSON.parse(localStorage.getItem(KEY) ?? '{}'));
	} catch {
		return {};
	}
}

const files = $state(read());

export const isDone = (id: string) => files[id] === true;

export function toggleDone(id: string) {
	if (files[id]) delete files[id];
	else files[id] = true;
	try {
		localStorage.setItem(KEY, JSON.stringify(files));
	} catch {
		// Storage can be full or blocked; the tick still holds until the page closes.
	}
}
