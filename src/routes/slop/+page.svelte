<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import SlopCard from '#lib/components/SlopCard.svelte';
	import { KINDS, SORTS } from '#lib/kinds.ts';
	import { VOTES_TO_RANK } from '#lib/rank.ts';
	import { PAGE_SIZE, parseFilter, select } from '#lib/select.ts';
	import { addSlop, STATIC, to } from '#lib/site.ts';

	let { data } = $props();
	// In the read-only copy the address is only known in the browser.
	let started = $state(false);
	onMount(() => {
		started = true;
	});
	let f = $derived(started && data.everything ? parseFilter(page.url.searchParams) : data.filter);
	let list = $derived(started && data.everything ? select(data.everything, f) : data);

	function link(change: Record<string, string | number | null>) {
		const q = new URLSearchParams();
		for (const [k, v] of Object.entries({ ...f, page: 1, ...change })) {
			if (v && !(k === 'sort' && v === 'top') && !(k === 'page' && v === 1)) q.set(k, String(v));
		}
		return to(q.size ? `/slop?${q}` : '/slop');
	}
</script>

<svelte:head><title>AI slop | AU Slop Dump</title></svelte:head>

<div class="title">
	<h1>AI slop</h1>
	<a class="btn primary" href={addSlop(f.course)}>Add an AI answer</a>
</div>

<!-- Works as a plain GET form; with JavaScript it applies on change. -->
<form class="filters">
	<label class="field">
		<span>Course</span>
		<select
			name="course"
			value={f.course ?? ''}
			onchange={(e) => goto(link({ course: e.currentTarget.value }))}
		>
			<option value="">All courses</option>
			{#each data.courses as c (c.url)}<option value={c.url}>{c.name}</option>{/each}
		</select>
	</label>
	<label class="field">
		<span>Kind</span>
		<select
			name="kind"
			value={f.kind ?? ''}
			onchange={(e) => goto(link({ kind: e.currentTarget.value }))}
		>
			<option value="">All kinds</option>
			{#each Object.entries(KINDS) as [k, name] (k)}<option value={k}>{name}</option>{/each}
		</select>
	</label>
	<noscript><button class="btn">Filter</button></noscript>
</form>

<nav class="chips" aria-label="Sort">
	{#each Object.entries(SORTS) as [k, name] (k)}
		<a href={link({ sort: k })} aria-current={f.sort === k ? 'page' : undefined}>{name}</a>
	{/each}
</nav>

{#if f.sort === 'waiting'}
	<p class="muted note">
		These are draft pull requests. Each one joins the ranking after {VOTES_TO_RANK} votes.
		{#if STATIC}
			Open one to vote on it.
		{:else}
			<a href="/vote">Help sort them</a>
		{/if}
	</p>
{/if}

{#if list.items.length}
	<ul class="cards">
		{#each list.items as s, i (s.id)}
			<li>
				<SlopCard
					slop={s}
					rank={f.sort === 'top' && !f.course && !f.kind ? (f.page - 1) * PAGE_SIZE + i + 1 : null}
					showCourse={!f.course}
				/>
			</li>
		{/each}
	</ul>
{:else}
	<p class="panel empty">
		{f.course || f.kind
			? 'Nothing matches these filters.'
			: f.sort === 'waiting'
				? 'Nothing is waiting for votes.'
				: `Nothing has ${VOTES_TO_RANK} votes yet.`}
	</p>
{/if}

{#if f.page > 1 || list.hasMore}
	<div class="pages">
		{#if f.page > 1}<a class="btn" href={link({ page: f.page - 1 })}>Previous</a>{/if}
		{#if list.hasMore}<a class="btn" href={link({ page: f.page + 1 })}>Next</a>{/if}
	</div>
{/if}

<style>
	.title {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		margin-bottom: 1.3rem;
	}
	.filters {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(15rem, 100%), 1fr));
		gap: 1rem;
		max-width: 44rem;
	}
	.chips {
		margin: 1.4rem 0;
	}
	.note {
		margin-bottom: 1.2rem;
	}
	.empty {
		padding: 1rem;
	}
	.pages {
		display: flex;
		gap: 0.7rem;
		margin-top: 1rem;
	}
</style>
