<script lang="ts">
	import { goto } from '$app/navigation';
	import SlopList from '#lib/components/SlopList.svelte';
	import { KINDS, SORTS } from '#lib/kinds.ts';

	let { data } = $props();
	let f = $derived(data.filter);

	function link(change: Record<string, string | number | null>) {
		const q = new URLSearchParams();
		for (const [k, v] of Object.entries({ ...f, page: 1, ...change })) {
			if (v && !(k === 'sort' && v === 'top') && !(k === 'page' && v === 1)) q.set(k, String(v));
		}
		return q.size ? `/slop?${q}` : '/slop';
	}
</script>

<svelte:head><title>AI slop | AU Slop Dump</title></svelte:head>

<div class="title">
	<h1>AI slop</h1>
	<a class="btn primary" href="/slop/new{f.course ? `?course=${f.course}` : ''}">Add an AI answer</a>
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

<nav class="sorts" aria-label="Sort">
	{#each Object.entries(SORTS) as [k, name] (k)}
		<a href={link({ sort: k })} aria-current={f.sort === k ? 'page' : undefined}>{name}</a>
	{/each}
</nav>

{#if data.items.length}
	<SlopList items={data.items} />
{:else}
	<p class="panel empty">
		{f.course || f.kind ? 'Nothing matches these filters.' : 'Nobody has posted anything yet.'}
	</p>
{/if}

{#if f.page > 1 || data.hasMore}
	<div class="pages">
		{#if f.page > 1}<a class="btn" href={link({ page: f.page - 1 })}>Previous</a>{/if}
		{#if data.hasMore}<a class="btn" href={link({ page: f.page + 1 })}>Next</a>{/if}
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
	.sorts {
		display: flex;
		gap: 1.3rem;
		margin: 1.2rem 0 0.7rem;
	}
	.sorts a {
		padding: 0.4rem 0;
		border-bottom: 3px solid transparent;
		color: var(--muted);
		font-weight: 650;
		text-decoration: none;
	}
	.sorts a[aria-current] {
		color: var(--ink);
		border-color: var(--ink);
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
