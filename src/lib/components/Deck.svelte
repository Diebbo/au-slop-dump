<script lang="ts">
	import { KINDS } from '#lib/kinds.ts';
	import { VOTES_TO_RANK } from '#lib/rank.ts';
	import type { Card } from '#lib/server/cards.ts';
	import Bin from './Bin.svelte';
	import Icon from './Icon.svelte';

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
		<div class="table">
			<div class="pile">
				{#each cards.slice(index + 1, index + 3) as next, i (next.id)}
					<div class="under" style:--i={i + 1} style:--kind="var(--{next.kind})"></div>
				{/each}
				{#key card.id}
					<!-- Dragging duplicates the two bins, which are the accessible controls. -->
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<article
						class={['card', { dragging }]}
						style:--kind="var(--{card.kind})"
						style:transform="translateX({dx}px) rotate({dx / 45}deg)"
						onpointerdown={down}
						onpointermove={move}
						onpointerup={up}
						onpointercancel={cancel}
						ondragstart={(e) => e.preventDefault()}
					>
						<header>
							<Icon name={card.kind} size={34} />
							<div>
								<h2>{card.title}</h2>
								<p class="small">{card.course}, {KINDS[card.kind].toLowerCase()} by {card.model}</p>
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
			<button class="vote left" onclick={() => choose(-1)} disabled={busy}>
				<Bin mark="cross" open={dx < 0 ? lean : 0} /> <span>Unreadable</span>
			</button>
			<button class="btn quiet skip" onclick={() => choose(0)} disabled={busy}>Skip</button>
			<button class="vote right" onclick={() => choose(1)} disabled={busy}>
				<Bin mark="check" open={dx > 0 ? lean : 0} /> <span>Useful</span>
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
					{total === 1
						? 'You are the first to vote.'
						: total === VOTES_TO_RANK
							? 'That was the last vote it needed: it is in the ranking now.'
							: `${agree} of ${total} say the same.`}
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
		container-type: inline-size;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.6rem;
	}
	/* Bins below the card, or on either side of it when there is room */
	.table {
		display: grid;
		grid-template: 'pile pile pile' auto 'left skip right' auto / 1fr auto 1fr;
		gap: 1.4rem 0.6rem;
		align-items: center;
	}
	.pile {
		grid-area: pile;
		position: relative;
	}
	.card,
	.under {
		border-radius: 18px;
		background: var(--surface);
		box-shadow: var(--lift);
	}
	.under {
		position: absolute;
		inset: 0;
		transform: translateY(calc(var(--i) * 9px)) scale(calc(1 - var(--i) * 0.025));
		z-index: calc(0 - var(--i));
		border-bottom: 8px solid var(--kind);
	}
	.pile {
		isolation: isolate;
	}
	.card {
		position: relative;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		height: min(54vh, 33rem);
		height: min(54dvh, 33rem);
		overflow: hidden;
		touch-action: pan-y;
		transition: transform 0.22s ease-out;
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
		gap: 0.9rem;
		align-items: center;
		padding: 1rem 1.2rem;
		background: var(--kind);
		color: var(--on-sign);
		user-select: none;
	}
	h2 {
		font-size: 1.25rem;
		overflow-wrap: anywhere;
		margin-bottom: 0.15rem;
	}
	.scroll {
		overflow-y: auto;
		touch-action: pan-y; /* not inherited past a scroll container, so .card alone is not enough */
		padding: 1.2rem;
	}
	.asked {
		margin-bottom: 1.2rem;
		padding: 0.8rem 1rem;
		border-radius: var(--radius);
		background: var(--sunken);
	}
	.asked h3 {
		font-size: 0.875rem;
		color: var(--muted);
		margin-bottom: 0.2rem;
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
		top: 42%;
		left: 50%;
		translate: -50% -50%;
		rotate: -6deg;
		padding: 0.5rem 1.4rem;
		border-radius: var(--radius);
		font-size: 2rem;
		font-weight: 900;
		letter-spacing: -0.02em;
		color: var(--on-sign);
		pointer-events: none;
	}
	.stamp.useful {
		background: var(--useful);
	}
	.stamp.unreadable {
		background: var(--unreadable);
	}
	.vote {
		--bin-mark: var(--c);
		position: relative;
		z-index: 1; /* stays visible above a dragged card */
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.7rem;
		min-height: 4.2rem;
		padding: 0.4rem 0.6rem;
		border: 0;
		border-radius: 14px;
		background: var(--c);
		color: var(--on-sign);
		font-size: 1.05rem;
		font-weight: 800;
		cursor: pointer;
		transition: filter 0.15s;
	}
	.vote:hover {
		filter: brightness(1.12);
	}
	.vote :global(svg) {
		width: 32px;
		height: 37px;
	}
	.left {
		grid-area: left;
		--c: var(--unreadable);
	}
	.right {
		grid-area: right;
		--c: var(--useful);
	}
	.skip {
		grid-area: skip;
		min-height: 4.2rem;
		color: var(--muted);
	}
	@container (min-width: 50rem) {
		.table {
			grid-template: 'left pile right' auto '. skip .' auto / 9rem minmax(0, 1fr) 9rem;
			gap: 1.2rem 1.8rem;
		}
		.vote {
			flex-direction: column;
			min-height: 13rem;
			gap: 1.1rem;
			border-radius: 18px;
		}
		.vote :global(svg) {
			width: 84px;
			height: 97px;
		}
		.skip {
			justify-self: center;
			min-height: 2.75rem;
			margin-top: 0.6rem;
		}
	}
	@container (max-width: 24rem) {
		.vote {
			font-size: 0.95rem;
			gap: 0.4rem;
		}
		.skip {
			padding-inline: 0.5rem;
		}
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
		border-radius: 4px;
		background: var(--surface);
	}
	@media (pointer: coarse) {
		.keys {
			display: none;
		}
	}
</style>
