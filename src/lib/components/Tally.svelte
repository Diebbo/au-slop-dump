<script lang="ts">
	import { MIN_VOTES, verdict } from '#lib/rank.ts';
	let { useful, unreadable }: { useful: number; unreadable: number } = $props();

	const LABEL = {
		unsorted: 'Not sorted yet',
		useful: 'Useful',
		unreadable: 'Unreadable',
		split: 'Split opinion'
	};
	let total = $derived(useful + unreadable);
	let v = $derived(verdict(useful, unreadable));
</script>

<span class="tally">
	<strong class={v}>{LABEL[v]}</strong>
	<span class="bar" aria-hidden="true">
		{#if v !== 'unsorted'}
			<span class="u" style:flex-grow={useful}></span>
			<span class="n" style:flex-grow={unreadable}></span>
		{/if}
	</span>
	<span class="muted small">
		{#if v === 'unsorted'}
			{total} of {MIN_VOTES} votes needed
		{:else}
			{useful} of {total} found it useful
		{/if}
	</span>
</span>

<style>
	.tally {
		display: grid;
		gap: 0.2rem;
		width: 11.5rem;
		line-height: 1.3;
	}
	strong {
		font-size: 0.95rem;
	}
	.unsorted {
		color: var(--muted);
		font-weight: 600;
	}
	.bar {
		display: flex;
		height: 6px;
		border-radius: 3px;
		overflow: hidden;
		background: var(--line);
	}
	.u {
		background: var(--useful);
	}
	.n {
		background: var(--unreadable);
	}
</style>
