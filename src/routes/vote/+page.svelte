<script lang="ts">
	import { untrack } from 'svelte';
	import { refreshAll } from '$app/navigation';
	import Deck from '#lib/components/Deck.svelte';
	import Icon from '#lib/components/Icon.svelte';

	let { data } = $props();

	// Held still while voting: a background refresh must not reshuffle the cards underneath.
	let cards = $state.raw(untrack(() => data.cards));
	let finished = $state(untrack(() => data.cards.length === 0));

	async function finish() {
		finished = true;
		await refreshAll();
	}
	function more() {
		cards = data.cards;
		finished = false;
	}
</script>

<svelte:head><title>Vote | AU Slop Dump</title></svelte:head>

<div class={{ narrow: !data.user || finished }}>
	<h1>Useful or unreadable?</h1>
	{#if !data.user}
		<p>
			Votes decide which AI answers rise to the top. Sign in with GitHub so that each person counts
			once. Your vote is a 👍 or 👎 on the entry's pull request, visible to everyone there.
		</p>
		<a class="btn primary" href="/auth/login?next=/vote" data-sveltekit-reload>
			<Icon name="github" size={18} /> Sign in with GitHub
		</a>
	{:else if !finished}
		{#key cards}<Deck {cards} onfinish={finish} />{/key}
	{:else if data.cards.length}
		<p>There is more to sort.</p>
		<button class="btn primary" onclick={more}>Keep going</button>
	{:else}
		<p>Everything is sorted. New entries show up here as people post them.</p>
		<a class="btn" href="/slop">See the ranking</a>
	{/if}
</div>

<style>
	h1 {
		margin-bottom: 1.2rem;
		text-align: center;
	}
	p {
		margin-bottom: 1.2rem;
	}
</style>
