<script lang="ts">
	import { deserialize } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import type { Card } from '#lib/server/cards.ts';
	import Deck from './Deck.svelte';

	const CHECK_EVERY = 5 * 60 * 1000;

	let cards = $state<Card[]>([]);
	let finished = $state<number | null>(null);
	let stopError = $state('');
	let dialog = $state<HTMLDialogElement>();

	// Never interrupt someone who is writing an entry or already voting.
	const interruptible = () => !['/slop/new', '/material/new', '/vote', '/settings'].includes(page.url.pathname);

	async function check() {
		if (cards.length || document.hidden || !interruptible()) return;
		try {
			const res = await fetch('/api/daily', { method: 'POST' });
			if (res.ok) cards = await res.json();
		} catch {
			// Offline. The next check will do.
		}
	}

	$effect(() => {
		// Re-runs on navigation, so a prompt held back by /slop/new appears afterwards.
		page.url.pathname;
		const first = setTimeout(check, 1500);
		const timer = setInterval(check, CHECK_EVERY);
		return () => {
			clearTimeout(first);
			clearInterval(timer);
		};
	});

	$effect(() => {
		if (cards.length) dialog?.showModal();
	});

	function closed() {
		cards = [];
		finished = null;
		refreshAll();
	}

	async function stopAsking() {
		stopError = '';
		try {
			const res = await fetch('/settings?/stopDaily', { method: 'POST', body: new FormData() });
			if (deserialize(await res.text()).type !== 'success') throw new Error();
			dialog?.close();
		} catch {
			stopError = 'That did not save. You can also turn it off in settings.';
		}
	}
</script>

<svelte:document onvisibilitychange={check} />

{#if cards.length}
	<dialog bind:this={dialog} onclose={closed} aria-labelledby="daily-title">
		{#if finished === null}
			<div class="top">
				<h2 id="daily-title">Time to sort some slop</h2>
				<button class="btn quiet" onclick={() => dialog?.close()}>Not today</button>
			</div>
			<Deck {cards} onfinish={(n) => (finished = n)} />
			<p class="small muted">
				You get this once a day.
				<button class="stop" onclick={stopAsking}>Stop asking me</button>
				{#if stopError}<span class="error">{stopError}</span>{/if}
			</p>
		{:else}
			<div class="end">
				<h2 id="daily-title">Done for today</h2>
				<p>
					{finished === 0
						? 'You skipped everything this time.'
						: `You sorted ${finished} ${finished === 1 ? 'entry' : 'entries'}.`}
				</p>
				<button class="btn primary" onclick={() => dialog?.close()}>Close</button>
			</div>
		{/if}
	</dialog>
{/if}

<style>
	dialog {
		width: min(42rem, 100vw - 1.5rem);
		max-height: calc(100dvh - 1.5rem);
		padding: 1rem;
		border: 1px solid var(--line);
		border-radius: 10px;
		background: var(--bg);
		color: var(--ink);
		overflow-x: hidden;
	}
	dialog::backdrop {
		background: rgb(8 14 19 / 0.65);
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 0.7rem;
	}
	.stop {
		padding: 0;
		border: 0;
		background: none;
		color: var(--link);
		text-decoration: underline;
		cursor: pointer;
	}
	.end {
		display: grid;
		justify-items: start;
		gap: 0.8rem;
		padding: 1rem;
	}
</style>
