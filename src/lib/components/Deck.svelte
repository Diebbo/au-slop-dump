<script lang="ts">
	import { KINDS } from '#lib/kinds.ts';
	import type { Card } from '#lib/server/cards.ts';
	import Icon from './Icon.svelte';
	import Sign from './Sign.svelte';

	type Value = -1 | 0 | 1;
	let { cards, onfinish }: { cards: Card[]; onfinish?: (sorted: number) => void } = $props();

	const THRESHOLD = 110;
	const WORD = { [-1]: 'unreadable', 0: 'skipped', 1: 'useful' } as const;

	let index = $state(0);
	let dx = $state(0);
	let dragging = $state(false);
	let busy = $state(false);
	let sorted = $state(0);
	let error = $state('');
	let last = $state<{ value: Value; useful: number; unreadable: number } | null>(null);
	let scroller = $state<HTMLElement>();

	let card = $derived(cards[index]);
	let lean = $derived(Math.min(1, Math.abs(dx) / THRESHOLD));

	async function send(slopId: number, value: Value | null) {
		const res = await fetch('/api/vote', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ slopId, value })
		});
		const body = await res.json().catch(() => ({}));
		if (!res.ok) throw Object.assign(new Error(body.message), { status: res.status });
		return body as { useful: number; unreadable: number };
	}

	async function choose(value: Value) {
		if (!card || busy) return;
		busy = true;
		error = '';
		dx = value * 700; // the card leaves while the vote is on its way
		try {
			const tally = await send(card.id, value);
			last = { value, ...tally };
			if (value !== 0) sorted++;
			next();
		} catch (e) {
			// Deleted while it sat in the deck: nothing left to vote on, so move past it.
			if ((e as { status?: number }).status === 404) {
				last = null;
				next();
			} else {
				dx = 0;
				error = (e as Error).message || 'Your vote was not saved. Check your connection and try again.';
			}
		} finally {
			busy = false;
		}
	}

	function next() {
		index++;
		dx = 0;
		scroller?.scrollTo(0, 0);
		if (index >= cards.length) onfinish?.(sorted);
	}

	async function undo() {
		if (busy || !last || index === 0) return;
		busy = true;
		error = '';
		try {
			await send(cards[index - 1].id, null);
			if (last.value !== 0) sorted--;
			index--;
			last = null;
		} catch {
			error = 'That vote could not be taken back. Check your connection and try again.';
		} finally {
			busy = false;
		}
	}

	let start: { x: number; y: number; id: number } | null = null;

	function down(e: PointerEvent) {
		if (busy || !e.isPrimary || e.button !== 0) return;
		start = { x: e.clientX, y: e.clientY, id: e.pointerId };
	}
	function move(e: PointerEvent) {
		if (!start || e.pointerId !== start.id) return;
		const x = e.clientX - start.x;
		if (!dragging) {
			if (Math.abs(x) < 10 || Math.abs(x) < Math.abs(e.clientY - start.y)) return;
			// Capture only once it is clearly a swipe, so links in the card stay clickable.
			dragging = true;
			(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		}
		dx = x;
	}
	function up() {
		start = null;
		if (!dragging) return;
		dragging = false;
		if (Math.abs(dx) >= THRESHOLD) choose(dx > 0 ? 1 : -1);
		else dx = 0;
	}
	function cancel() {
		start = null;
		dragging = false;
		if (!busy) dx = 0;
	}

	/** Code, tables and maths scroll sideways only if they overflow; otherwise a swipe is a vote. */
	function swipeable(node: HTMLElement) {
		for (const el of node.querySelectorAll<HTMLElement>('pre, table, .math')) {
			if (el.scrollWidth <= el.clientWidth) el.style.touchAction = 'pan-y';
		}
	}

	function key(e: KeyboardEvent) {
		if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !card) return;
		if ((e.target as HTMLElement).closest('input, textarea, select, .prose pre')) return;
		if (e.key === 'ArrowRight') choose(1);
		else if (e.key === 'ArrowLeft') choose(-1);
		else if (e.key === 's') choose(0);
		else if (e.key === 'z') undo();
		else return;
		e.preventDefault();
	}
</script>

<svelte:window onkeydown={key} />

<div class="deck">
	{#if card}
		<div>
			{#key card.id}
				<!-- Dragging duplicates the buttons below, which are the accessible controls. -->
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<article
					class={['card', 'panel', { dragging }]}
					style:transform="translateX({dx}px) rotate({dx / 45}deg)"
					onpointerdown={down}
					onpointermove={move}
					onpointerup={up}
					onpointercancel={cancel}
					ondragstart={(e) => e.preventDefault()}
				>
					<header>
						<Sign kind={card.kind} size={44} />
						<div>
							<h2>{card.title}</h2>
							<p class="muted small">{card.course}, {KINDS[card.kind].toLowerCase()} by {card.model}</p>
						</div>
					</header>
					<div class="scroll" bind:this={scroller}>
						<section class="asked">
							<h3>Asked</h3>
							<p>{card.prompt}</p>
						</section>
						<!-- Escaped and sanitised on the server, see markdown.ts -->
						<div class="prose" {@attach swipeable}>{@html card.html}</div>
					</div>
					{#if dx !== 0}
						<div class="stamp {dx > 0 ? 'useful' : 'unreadable'}" style:opacity={lean}>
							{dx > 0 ? 'Useful' : 'Unreadable'}
						</div>
					{/if}
				</article>
			{/key}
		</div>

		<div class="controls">
			<button class="vote unreadable" onclick={() => choose(-1)} disabled={busy}>
				<Icon name="cross" /> Unreadable
			</button>
			<button class="btn skip" onclick={() => choose(0)} disabled={busy}>Skip</button>
			<button class="vote useful" onclick={() => choose(1)} disabled={busy}>
				<Icon name="check" /> Useful
			</button>
		</div>
	{/if}

	<div class="status small" aria-live="polite">
		{#if error}
			<span class="error">{error}</span>
		{:else if last}
			<span>
				{#if last.value === 0}
					Skipped. It may come back in a week.
				{:else}
					{const agree = $derived(last.value === 1 ? last.useful : last.unreadable)}
					{const total = $derived(last.useful + last.unreadable)}
					You said {WORD[last.value]}.
					{total === 1 ? 'You are the first to vote.' : `${agree} of ${total} say the same.`}
				{/if}
			</span>
			<button class="undo" onclick={undo} disabled={busy}><Icon name="undo" size={16} /> Undo</button>
		{:else if card}
			<span class="muted keys">
				Swipe the card, or press <kbd>←</kbd> <kbd>→</kbd> to vote and <kbd>S</kbd> to skip
			</span>
		{/if}
		{#if card}<span class="muted count">{index + 1} of {cards.length}</span>{/if}
	</div>
</div>

<style>
	.deck {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.9rem;
	}
	.card {
		position: relative;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		height: min(56vh, 34rem);
		height: min(56dvh, 34rem);
		overflow: hidden;
		touch-action: pan-y;
		transition: transform 0.2s ease-out;
		cursor: grab;
	}
	.card.dragging {
		transition: none;
		cursor: grabbing;
		user-select: none;
	}
	header {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.8rem;
		align-items: center;
		padding: 0.9rem 1rem;
		border-bottom: 1px solid var(--line);
		user-select: none;
	}
	h2 {
		font-size: 1.1rem;
		overflow-wrap: anywhere;
	}
	.scroll {
		overflow-y: auto;
		touch-action: pan-y; /* not inherited past a scroll container, so .card alone is not enough */
		padding: 1rem;
	}
	.asked {
		margin-bottom: 1.1rem;
		padding-bottom: 1rem;
		border-bottom: 1px dashed var(--line);
	}
	.asked h3 {
		font-size: 0.875rem;
		color: var(--muted);
	}
	.asked p {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 5;
		line-clamp: 5;
		overflow: hidden;
	}
	.stamp {
		position: absolute;
		top: 38%;
		left: 50%;
		translate: -50% -50%;
		padding: 0.5rem 1.3rem;
		border-radius: var(--radius);
		font-size: 1.7rem;
		font-weight: 850;
		color: var(--on-sign);
		pointer-events: none;
	}
	.useful {
		background: var(--useful);
	}
	.unreadable {
		background: var(--unreadable);
	}
	.controls {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		gap: 0.6rem;
	}
	.vote {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		min-height: 3.4rem;
		border: 0;
		border-radius: var(--radius);
		color: var(--on-sign);
		font-weight: 750;
		cursor: pointer;
	}
	.vote:hover {
		filter: brightness(1.1);
	}
	.skip {
		min-height: 3.4rem;
	}
	.status {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem 0.8rem;
		min-height: 2rem;
	}
	.count {
		margin-left: auto;
		font-variant-numeric: tabular-nums;
	}
	.undo {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		min-height: 2rem;
		padding: 0 0.4rem;
		border: 0;
		background: none;
		color: var(--link);
		font-weight: 650;
		cursor: pointer;
	}
	kbd {
		font: inherit;
		padding: 0 0.35em;
		border: 1px solid var(--line);
		border-radius: 3px;
		background: var(--surface);
	}
	@media (pointer: coarse) {
		.keys {
			display: none;
		}
	}
</style>
