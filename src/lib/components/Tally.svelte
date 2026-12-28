<script lang="ts">
	import { verdict, VOTES_TO_RANK } from '#lib/rank.ts';
	let {
		useful,
		unreadable,
		ranked
	}: { useful: number; unreadable: number; ranked: boolean } = $props();

	const LABEL = {
		unsorted: 'Kept by a maintainer',
		useful: 'Useful',
		unreadable: 'Unreadable',
		split: 'Split opinion'
	};
	let total = $derived(useful + unreadable);
	let v = $derived(verdict(useful, unreadable));
	let missing = $derived(VOTES_TO_RANK - total);
</script>

<div class="tally">
	{#if ranked}
		<div class="line">
			<strong>{LABEL[v]}</strong>
			<span class="muted small">
				{total ? `${useful} of ${total} found it useful` : 'No votes yet'}
			</span>
		</div>
		<div class="bar" aria-hidden="true">
			{#if total}
				<span class="u" style:flex-grow={useful}></span>
				<span class="n" style:flex-grow={unreadable}></span>
			{/if}
		</div>
	{:else}
		<!-- How the votes went stays hidden until there are enough, so that early ones do not steer. -->
		<div class="line">
			<strong>Waiting for votes</strong>
			<span class="muted small">{missing} more to be ranked</span>
		</div>
		<div class="steps" aria-hidden="true">
			{#each { length: VOTES_TO_RANK }, i (i)}<span class={{ on: i < total }}></span>{/each}
		</div>
	{/if}
</div>

<style>
	.tally {
		display: grid;
		gap: 0.45rem;
	}
	.line {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: baseline;
		gap: 0 0.8rem;
	}
	.bar,
	.steps {
		display: flex;
		gap: 3px;
		height: 9px;
	}
	.bar span,
	.steps span {
		border-radius: 5px;
	}
	.bar:empty,
	.steps span {
		border-radius: 5px;
		background: var(--sunken);
	}
	.bar span {
		flex: 0 1 0;
	}
	.steps span {
		flex: 1;
	}
	.steps .on {
		background: var(--signal);
	}
	.u {
		background: var(--useful);
	}
	.n {
		background: var(--unreadable);
	}
</style>
