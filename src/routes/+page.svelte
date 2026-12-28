<script lang="ts">
	import Bin from '#lib/components/Bin.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import SlopCard from '#lib/components/SlopCard.svelte';
	import { VOTES_TO_RANK } from '#lib/rank.ts';
	import { addSlop, STATIC, to, voteUrl } from '#lib/site.ts';

	let { data } = $props();

	let query = $state('');
	let degree = $derived(data.degree);
	let words = $derived(query.toLowerCase().split(/\s+/).filter(Boolean));
	let matches = $derived(
		Object.keys(data.courses).filter((url) =>
			words.every((w) => data.courses[url].name.toLowerCase().includes(w))
		)
	);
	// The pile in the banner: what needs votes, or else what is already ranked.
	let pile = $derived((data.waiting.length ? data.waiting : (data.top ?? [])).slice(0, 3));
</script>

<svelte:head>
	<title>AU Slop Dump: study material for computer science in Aarhus</title>
	<meta
		name="description"
		content="Student-made study material and voted-on AI answers for computer science courses at Aarhus University."
	/>
</svelte:head>

{#snippet courseList(urls: string[])}
	<ul class="courses">
		{#each urls as url (url)}
			<li>
				<a href={to(`/courses/${url}`)}>
					<span>{data.courses[url].name}</span>
					{#if data.courses[url].slop}
						<span class="n" title="AI answers">{data.courses[url].slop}</span>
					{/if}
				</a>
			</li>
		{/each}
	</ul>
{/snippet}

<section class="hero">
	<div class="inside">
		<div class="pitch">
			<h1>Keep the good slop. Bin the rest.</h1>
			<p>
				Students in Aarhus post what a chatbot told them. You
				{STATIC ? 'vote on GitHub' : 'swipe'}: useful or unreadable. After {VOTES_TO_RANK} votes it joins
				the ranking.
			</p>
			<div class="go">
				<a class="btn signal" href={voteUrl}>Start sorting</a>
				<a class="btn ghost" href={addSlop()}>Add an AI answer</a>
			</div>
		</div>
		{#if pile.length}
			<div class="pile">
				{#each pile as s, i (s.id)}
					<div class="slot" style:--i={i} style:--from={i - (pile.length - 1) / 2}>
						<SlopCard slop={s} />
					</div>
				{/each}
			</div>
		{:else}
			<div class="bins">
				<Bin mark="cross" size={150} />
				<Bin mark="check" size={150} open={0.7} />
			</div>
		{/if}
	</div>
</section>

<section aria-labelledby="courses">
	<div class="head">
		<h2 id="courses">Courses</h2>
		<label class="search">
			<span class="sr">Search all courses</span>
			<input type="search" bind:value={query} placeholder="Search all courses" />
		</label>
	</div>
	{#if words.length}
		{#if matches.length}
			{@render courseList(matches)}
		{:else}
			<p>No course matches “{query}”.</p>
		{/if}
	{:else}
		<nav class="chips" aria-label="Degree">
			{#each data.degrees as d (d.id)}
				<a
					href={to(`/?degree=${d.id}`)}
					onclick={(e) => {
						e.preventDefault();
						degree = d.id;
					}}
					aria-current={d.id === degree ? 'true' : undefined}>{d.name}</a
				>
			{/each}
		</nav>
		{#each data.degrees.find((d) => d.id === degree)?.groups ?? [] as g (g.mandatory)}
			{#if !g.mandatory}<h3 class="muted">Supplementary</h3>{/if}
			{@render courseList(g.courses)}
		{/each}
	{/if}
</section>

<section aria-labelledby="top">
	<div class="head">
		<h2 id="top">Most useful slop</h2>
		{#if data.top?.length}<a href={to('/slop')}>See the whole ranking</a>{/if}
	</div>
	{#if !data.top}
		<p class="panel empty">The entries could not be loaded from GitHub.</p>
	{:else if data.top.length}
		<ul class="cards">
			{#each data.top as s, i (s.id)}<li><SlopCard slop={s} rank={i + 1} /></li>{/each}
		</ul>
	{:else}
		<div class="panel empty">
			<Icon name="exam" size={30} />
			<p>
				Nothing has been voted useful yet.
				<a href={to('/slop?sort=waiting')}>See what is waiting</a>
			</p>
		</div>
	{/if}
</section>

<style>
	.hero {
		margin: -2.5rem calc(50% - 50vw) 0;
		padding: 0 1.25rem;
		background: var(--brand);
		color: #fff;
	}
	.inside {
		display: grid;
		grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
		align-items: center;
		gap: 2.5rem;
		max-width: 73.5rem;
		min-height: 27rem;
		margin: 0 auto;
		padding: 2rem 0 3.5rem;
	}
	h1 {
		font-size: clamp(2.6rem, 6.2vw, 4.7rem);
		line-height: 0.98;
		letter-spacing: -0.045em;
	}
	.pitch p {
		max-width: 34rem;
		margin: 1.4rem 0 1.8rem;
		font-size: 1.2rem;
	}
	.go {
		display: flex;
		flex-wrap: wrap;
		gap: 0.8rem;
	}
	.go .btn {
		min-height: 3.2rem;
		padding-inline: 1.5rem;
		font-size: 1.08rem;
		font-weight: 800;
	}
	.hero :focus-visible {
		outline-color: var(--signal);
	}
	.ghost {
		background: none;
		border-color: rgb(255 255 255 / 0.55);
		color: #fff;
	}
	.ghost:hover {
		border-color: #fff;
	}
	/* A loose handful of cards */
	.pile {
		display: grid;
		justify-items: center;
		color: var(--ink);
	}
	.slot {
		grid-area: 1 / 1;
		width: min(19rem, 84%);
		height: 18.5rem;
		z-index: calc(3 - var(--i));
		transform: translateX(calc(var(--from) * 5.6rem)) translateY(calc(var(--i) * 0.7rem))
			rotate(calc(var(--from) * 8deg));
		filter: drop-shadow(0 12px 22px rgb(4 20 48 / 0.4));
		transition: transform 0.25s ease-out;
	}
	.slot:is(:hover, :focus-within) {
		z-index: 4;
	}
	.bins {
		display: flex;
		justify-content: center;
		gap: 3rem;
		--bin-mark: var(--brand);
	}
	section:not(.hero) {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.1rem;
		margin-top: 3.2rem;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.6rem 1.5rem;
	}
	.head h2 {
		font-size: 1.8rem;
	}
	.search {
		flex: 0 1 20rem;
	}
	.sr {
		position: absolute;
		clip-path: inset(50%);
		width: 1px;
		height: 1px;
		overflow: hidden;
	}
	h3 {
		margin-top: 0.4rem;
		font-size: 1rem;
	}
	.courses {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(17rem, 100%), 1fr));
		gap: 0.7rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.courses a {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.8rem;
		height: 100%;
		min-height: 3.9rem;
		padding: 0.7rem 1.1rem;
		border-radius: 12px;
		background: var(--surface);
		box-shadow: var(--shadow);
		color: var(--ink);
		font-weight: 700;
		line-height: 1.25;
		text-decoration: none;
		transition:
			background 0.12s,
			color 0.12s;
	}
	.courses a:hover {
		background: var(--brand);
		color: #fff;
	}
	.n {
		flex: none;
		min-width: 1.7rem;
		padding: 0.1rem 0.45rem;
		border-radius: 1rem;
		background: var(--signal);
		color: var(--on-signal);
		font-size: 0.85rem;
		font-weight: 800;
		text-align: center;
	}
	.empty {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		padding: 1.4rem;
	}
	@media (max-width: 56rem) {
		.inside {
			grid-template-columns: minmax(0, 1fr);
			padding-top: 1.2rem;
		}
		.slot {
			transform: translateX(calc(var(--from) * 2.1rem)) translateY(calc(var(--i) * 0.5rem))
				rotate(calc(var(--from) * 5deg));
		}
	}
</style>
