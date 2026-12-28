<script lang="ts">
	import { courseName } from '#lib/catalog.ts';
	import { KINDS } from '#lib/kinds.ts';
	import type { SlopSummary } from '#lib/server/slop.ts';
	import Sign from './Sign.svelte';
	import Tally from './Tally.svelte';

	let {
		items,
		showCourse = true,
		compact = false
	}: { items: SlopSummary[]; showCourse?: boolean; compact?: boolean } = $props();
</script>

<ul class={['panel', { compact }]}>
	{#each items as s (s.id)}
		<li>
			<Sign kind={s.kind} />
			<div class="what">
				<a href="/slop/{s.id}">{s.title}</a>
				<p class="muted small">
					{#if showCourse}{courseName(s.course)},{/if}
					{showCourse ? KINDS[s.kind].toLowerCase() : KINDS[s.kind]} by {s.model}
				</p>
			</div>
			<Tally useful={s.useful} unreadable={s.unreadable} />
		</li>
	{/each}
</ul>

<style>
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li {
		position: relative;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.4rem 0.9rem;
		padding: 0.8rem 1rem;
	}
	li + li {
		border-top: 1px solid var(--line);
	}
	li:hover {
		background: color-mix(in srgb, var(--sunken) 45%, transparent);
	}
	a {
		color: var(--ink);
		font-weight: 700;
		line-height: 1.3;
		text-decoration: none;
		overflow-wrap: anywhere;
	}
	a:hover {
		text-decoration: underline;
	}
	/* The whole row is the target */
	a::after {
		content: '';
		position: absolute;
		inset: 0;
	}
	.compact li {
		grid-template-columns: auto minmax(0, 1fr);
		align-items: start;
	}
	.compact :global(.tally) {
		grid-column: 2;
	}
	@media (max-width: 40rem) {
		li {
			grid-template-columns: auto minmax(0, 1fr);
			align-items: start;
		}
		li :global(.tally) {
			grid-column: 2;
		}
	}
</style>
