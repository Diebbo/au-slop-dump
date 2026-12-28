<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import SlopCard from '#lib/components/SlopCard.svelte';
	import { isDone, toggleDone } from '#lib/done.svelte.ts';
	import type { Entry } from '#lib/server/materials.ts';
	import { addSlop, to } from '#lib/site.ts';

	let { data } = $props();

	let query = $state('');
	let index = $state<Entry[]>([]);

	$effect(() => {
		query = '';
		index = [];
		let stale = false;
		if (data.file === null) {
			Promise.resolve(data.index).then((i: Entry[] = []) => !stale && (index = i));
		}
		return () => (stale = true);
	});

	let crumbs = $derived(data.path ? data.path.split('/') : []);
	let title = $derived(crumbs.at(-1) ?? data.course.name);
	let words = $derived(query.toLowerCase().split(/\s+/).filter(Boolean));
	let shown = $derived(
		words.length
			? index.filter((e) => words.every((w) => e.path.toLowerCase().includes(w)))
			: (data.entries ?? [])
	);

	const href = (path: string) =>
		to(`/courses/${data.course.url}/${path.split('/').map(encodeURIComponent).join('/')}`);
	const date = (iso: string) =>
		new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
	const id = (e: Entry) => `${data.course.url}/${e.path}`;
	let target = $derived(data.prefs.newTab ? '_blank' : undefined);
</script>

<svelte:head><title>{title} | AU Slop Dump</title></svelte:head>

<nav class="crumbs small" aria-label="Breadcrumb">
	<a href={to('/')}>Courses</a>
	{#if crumbs.length}
		<span>/</span> <a href={to(`/courses/${data.course.url}`)}>{data.course.name}</a>
	{/if}
	{#each crumbs.slice(0, -1) as c, i (i)}
		<span>/</span> <a href={href(crumbs.slice(0, i + 1).join('/'))}>{c}</a>
	{/each}
</nav>
<h1>{title}</h1>

{#if data.file}
	{const f = $derived(data.file)}
	<div class="bar">
		<a class="btn" href={f.href} download><Icon name="download" size={18} /> Download</a>
		<span class="muted small">
			{[f.size, f.time && `updated ${date(f.time)}`].filter(Boolean).join(', ')}
		</span>
	</div>
	{#if f.view === 'pdf'}
		<iframe class="panel" src={f.href} title={f.name}></iframe>
	{:else if f.view === 'image'}
		<img class="panel" src={f.href} alt={f.name} />
	{:else if f.view === 'markdown'}
		<article class="panel prose doc">{@html f.html}</article>
	{:else if f.view === 'text'}
		<pre class="panel code"><code>{f.text}</code></pre>
	{:else}
		<p class="panel empty">This file cannot be shown here. Download it to open it.</p>
	{/if}
{:else}
	<div class={['cols', { single: crumbs.length > 0 }]}>
		<section aria-labelledby="files">
			<div class="head">
				<h2 id="files">Material</h2>
				<a href={data.contributeUrl}>Add files</a>
			</div>
			{#if index.length}
				<input
					type="search"
					bind:value={query}
					placeholder="Search {index.length} files in this course"
					aria-label="Search files in this course"
				/>
			{/if}
			{#if shown.length}
				<ul class="panel">
					{#each shown as e (e.path)}
						{const done = $derived(e.kind === 'file' && isDone(id(e)))}
						<li>
							{#if e.kind === 'file'}
								<input
									type="checkbox"
									checked={done}
									onchange={() => toggleDone(id(e))}
									aria-label="Mark {e.name} as studied"
								/>
							{:else}
								<Icon name={e.kind === 'dir' ? 'folder' : 'link'} size={20} />
							{/if}
							{#if e.kind === 'link'}
								<a href={e.href} target="_blank" rel="noopener noreferrer">{e.name}</a>
							{:else}
								<a class={{ done }} href={href(e.path)} target={e.kind === 'file' ? target : undefined}>
									{words.length ? e.path : e.name}
								</a>
							{/if}
							<span class="muted small size">{e.size ?? ''}</span>
							<span class="muted small time">{e.time ? date(e.time) : ''}</span>
						</li>
					{/each}
				</ul>
			{:else if words.length}
				<p class="panel empty">No file name matches “{query}”.</p>
			{:else}
				<p class="panel empty">
					{crumbs.length ? 'This folder is empty.' : 'No material for this course yet.'}
				</p>
			{/if}
		</section>

		{#if !crumbs.length}
			<section aria-labelledby="slop">
				<div class="head">
					<h2 id="slop">AI slop</h2>
					{#if data.slopCount > (data.slop?.length ?? 0)}
						<a href={to(`/slop?course=${data.course.url}${data.slop?.length ? '' : '&sort=waiting'}`)}>See all {data.slopCount}</a>
					{/if}
				</div>
				{#if !data.slop}
					<p class="panel empty">The entries could not be loaded from GitHub.</p>
				{:else if data.slop.length}
					<ul class="cards">
						{#each data.slop as s (s.id)}<li class="slop"><SlopCard slop={s} showCourse={false} /></li>{/each}
					</ul>
				{:else}
					<p class="panel empty">{data.slopCount
							? 'The AI answers for this course are still waiting for votes.'
							: 'No AI answers for this course yet.'}</p>
				{/if}
				<a class="btn" href={addSlop(data.course.url)}>Add an AI answer</a>
			</section>
		{/if}
	</div>
{/if}

<style>
	.crumbs {
		margin-bottom: 0.5rem;
		overflow-wrap: anywhere;
	}
	.crumbs span {
		color: var(--muted);
	}
	h1 {
		margin-bottom: 1.5rem;
		overflow-wrap: anywhere;
	}
	.cols {
		display: grid;
		grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
		gap: 2rem;
		align-items: start;
	}
	.cols.single {
		grid-template-columns: minmax(0, 1fr);
	}
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.7rem;
	}
	section > .btn {
		justify-self: start;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 1rem;
	}
	ul.panel {
		list-style: none;
		margin: 0;
		padding: 0.3rem 0;
	}
	.panel > li {
		display: grid;
		grid-template-columns: 1.25rem minmax(0, 1fr) auto 6.5rem;
		align-items: center;
		gap: 0.8rem;
		padding: 0.6rem 1.1rem;
	}
	.panel > li:hover {
		background: var(--sunken);
	}
	.panel > li a {
		font-weight: 650;
		text-decoration: none;
		overflow-wrap: anywhere;
	}
	.panel > li a:hover {
		text-decoration: underline;
	}
	.panel > li :global(svg) {
		color: var(--notes);
	}
	.done {
		color: var(--muted);
		text-decoration: line-through;
	}
	.size,
	.time {
		text-align: right;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.empty {
		padding: 1rem;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin-bottom: 1rem;
	}
	iframe {
		display: block;
		width: 100%;
		height: 80vh;
	}
	img.panel {
		max-width: 100%;
	}
	.doc {
		max-width: none;
		padding: 1.5rem;
	}
	.doc > :global(*) {
		max-width: 70ch;
	}
	.code {
		margin: 0;
		padding: 1rem;
		overflow-x: auto;
		font-size: 0.875rem;
	}
	@media (max-width: 52rem) {
		.cols {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (max-width: 36rem) {
		.panel > li {
			grid-template-columns: 1.25rem minmax(0, 1fr) auto;
		}
		.time {
			display: none;
		}
	}
</style>
