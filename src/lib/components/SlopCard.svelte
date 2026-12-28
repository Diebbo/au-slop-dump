<script lang="ts">
	import { courseName } from '#lib/catalog.ts';
	import { KINDS } from '#lib/kinds.ts';
	import type { SlopSummary } from '#lib/server/slop.ts';
	import Icon from './Icon.svelte';
	import Tally from './Tally.svelte';
	import { to } from '#lib/site.ts';

	let {
		slop: s,
		rank = null,
		showCourse = true
	}: { slop: SlopSummary; rank?: number | null; showCourse?: boolean } = $props();
</script>

<article style:--kind="var(--{s.kind})">
	<div class="label">
		<Icon name={s.kind} size={26} />
		<span>{KINDS[s.kind]}</span>
		{#if rank}<strong title="Place in the ranking">{rank}</strong>{/if}
	</div>
	<div class="text">
		<h3><a href={to(`/slop/${s.id}`)}>{s.title}</a></h3>
		{#if showCourse}<p class="muted small">{courseName(s.course)}</p>{/if}
		<p class="asked">{s.asked}</p>
	</div>
	<div class="foot">
		<Tally useful={s.useful} unreadable={s.unreadable} ranked={s.ranked} />
	</div>
</article>

<style>
	article {
		position: relative;
		display: grid;
		grid-template-rows: auto 1fr auto;
		height: 100%;
		border-radius: 14px;
		background: var(--surface);
		box-shadow: var(--shadow);
		overflow: hidden;
		transition:
			transform 0.18s ease-out,
			box-shadow 0.18s ease-out;
	}
	article:hover {
		transform: translateY(-4px);
		box-shadow: var(--lift);
	}
	.label {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 3.5rem;
		padding: 0.5rem 1.1rem;
		background: var(--kind);
		color: var(--on-sign);
		font-weight: 750;
	}
	.label strong {
		margin-left: auto;
		font-size: 1.9rem;
		font-weight: 900;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.text {
		padding: 1rem 1.1rem 0.4rem;
	}
	h3 {
		font-size: 1.18rem;
		font-weight: 800;
		letter-spacing: -0.01em;
		margin-bottom: 0.25rem;
		overflow-wrap: anywhere;
	}
	a {
		color: var(--ink);
		text-decoration: none;
	}
	/* The whole card is the target */
	a::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 14px;
	}
	a:focus-visible {
		outline: none;
	}
	a:focus-visible::after {
		outline: 3px solid var(--link);
		outline-offset: -3px;
	}
	.asked {
		margin-top: 0.7rem;
		color: var(--muted);
		overflow-wrap: anywhere;
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
	}
	.foot {
		padding: 0.7rem 1.1rem 1.1rem;
	}
</style>
