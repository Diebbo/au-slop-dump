<script lang="ts">
	import SlopList from '#lib/components/SlopList.svelte';
	let { data } = $props();
</script>

<svelte:head>
	<title>AU Slop Dump: study material for computer science in Aarhus</title>
	<meta
		name="description"
		content="Student-made study material and voted-on AI answers for computer science courses at Aarhus University."
	/>
</svelte:head>

<div class="intro">
	<h1>Study material by students, and AI answers sorted by them</h1>
	<p class="muted">
		Pick a course for notes, exercises and old exams. The AI slop is kept separate and ranked by votes.
	</p>
</div>

<div class="cols">
	<section aria-labelledby="courses">
		<h2 id="courses">Courses</h2>
		{#each data.degrees as d, i (d.id)}
			<details class="panel" open={i === 0}>
				<summary>{d.name}</summary>
				{#each [true, false] as mandatory (mandatory)}
					{const list = $derived(d.courses.filter((c) => c.mandatory === mandatory))}
					{#if list.length}
						{#if !mandatory}<h3 class="muted small">Supplementary</h3>{/if}
						<ul>
							{#each list as c (c.url)}
								<li>
									<a href="/courses/{c.url}">{c.name}</a>
									{#if c.slop}<span class="muted small">{c.slop} slop</span>{/if}
								</li>
							{/each}
						</ul>
					{/if}
				{/each}
			</details>
		{/each}
	</section>

	<section aria-labelledby="top">
		<div class="head">
			<h2 id="top">Most useful slop</h2>
			<a href="/slop">See all</a>
		</div>
		{#if !data.top}
			<p class="panel empty">The entries could not be loaded from GitHub.</p>
		{:else if data.top.length}
			<SlopList items={data.top} compact />
		{:else}
			<p class="panel empty">Nobody has posted anything yet.</p>
		{/if}
		<a class="btn" href="/slop/new">Add an AI answer</a>
	</section>
</div>

<style>
	.intro {
		display: grid;
		gap: 0.6rem;
		max-width: 44rem;
		margin-bottom: 2rem;
	}
	.cols {
		display: grid;
		grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
		gap: 2rem;
		align-items: start;
	}
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.7rem;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	summary {
		padding: 0.8rem 1rem;
		font-weight: 700;
		cursor: pointer;
	}
	details h3 {
		padding: 0.6rem 1rem 0;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0 0 0.6rem;
	}
	li {
		position: relative;
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 1rem;
		padding: 0.4rem 1rem;
	}
	li:hover {
		background: var(--sunken);
	}
	li a {
		text-decoration: none;
	}
	li a::after {
		content: '';
		position: absolute;
		inset: 0;
	}
	li span {
		white-space: nowrap;
	}
	.empty {
		padding: 1rem;
	}
	.btn {
		justify-self: start;
	}
	@media (max-width: 52rem) {
		.cols {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
