import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

export const SESSION_COOKIE = 'session';
export const SESSION_SECONDS = 60 * 60 * 24 * 30;

/** `token` acts on GitHub as this person. It must never reach the browser in readable form. */
export type User = { id: number; login: string; avatarUrl: string | null; token: string };

const keyFrom = (secret: string) => createHash('sha256').update(secret).digest();
export const randomToken = () => randomBytes(32).toString('base64url');

/** Encrypts and authenticates the session, so it can live in a cookie instead of a database. */
export function seal(user: User, expiresAt: number, secret: string): string {
	const iv = randomBytes(12);
	const cipher = createCipheriv('aes-256-gcm', keyFrom(secret), iv);
	const data = Buffer.concat([cipher.update(JSON.stringify({ user, expiresAt })), cipher.final()]);
	return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64url');
}

export function unseal(cookie: string, secret: string, now = Date.now()): User | null {
	try {
		const raw = Buffer.from(cookie, 'base64url');
		const decipher = createDecipheriv('aes-256-gcm', keyFrom(secret), raw.subarray(0, 12), {
			authTagLength: 16
		});
		decipher.setAuthTag(raw.subarray(12, 28));
		const text = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString();
		const { user, expiresAt } = JSON.parse(text);
		return expiresAt > now ? user : null;
	} catch {
		return null; // tampered with, or sealed with an older secret
	}
}

/** Accepts only paths on this site, so sign-in cannot be used as an open redirect. */
export function safeNext(next: string | null | undefined, origin: string): string {
	try {
		const url = new URL(next || '/', origin);
		if (url.origin !== origin) return '/';
		// Re-checked as a string: "/.//evil.com" normalises to a protocol-relative path.
		const path = url.pathname + url.search;
		return path.startsWith('//') ? '/' : path;
	} catch {
		return '/';
	}
}
