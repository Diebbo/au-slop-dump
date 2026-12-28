<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '#lib/components/Icon.svelte';
	import Tally from '#lib/components/Tally.svelte';
	import { KINDS } from '#lib/kinds.ts';
	import { STATIC, to } from '#lib/site.ts';

	let { data, form } = $props();
	let s = $derived(data.slop);
	let date = $derived(
		new Date(s.createdAt).toLocaleDateString('en-GB', {
			day: 'numeric',
			month: 'long',
			year: 'numeric',
			timeZone: 'Europe/Copenhagen'
		})
	);
</script>

<svelte:head><title>{s.title} | AU Slop Dump</title></svelte:head>

<div class="narrow">
	<nav class="small" aria-label="Breadcrumb">
		<a href={to('/slop')}>AI slop</a> <span class="muted">/</span>
		<a href={to(`/courses/${s.course}`)}>{s.courseName}</a>
	</nav>

	<header style:background="var(--{s.kind})">
		<Icon name={s.kind} size={52} />
		<div>
			<h1>{s.title}</h1>
			<p class="small">
				{KINDS[s.kind]} by {s.model}, posted by
				<a href="https://github.com/{s.author}">{s.author}</a> on {date}.
				{s.merged ? 'Kept in the collection.' : s.ranked ? 'In the ranking.' : 'Not ranked yet.'}
			</p>
		</div>
	</header>

	<div class="panel verdict">
		<Tally useful={s.useful} unreadable={s.unreadable} ranked={s.ranked} />
		{#if STATIC}
			<a class="btn primary" href={s.url}><Icon name="github" size={18} /> Vote on GitHub</a>
			<p class="muted small how">React to the pull request with 👍 if it is useful or 👎 if it is unreadable.</p>
		{:else if data.own}
			<p class="muted small">You posted this, so others decide.</p>
		{:else}
			<form method="POST" action="?/vote" {@attach enhance()}>
				<button
					class={['btn', { on: data.mine === -1 }]}
					style:--c="var(--unreadable)"
					name="value"
					value={data.mine === -1 ? 'none' : '-1'}
					aria-pressed={data.mine === -1}><Icon name="cross" size={18} /> Unreadable</button
				>
				<button
					class={['btn', { on: data.mine === 1 }]}
					style:--c="var(--useful)"
					name="value"
					value={data.mine === 1 ? 'none' : '1'}
					aria-pressed={data.mine === 1}><Icon name="check" size={18} /> Useful</button
				>
			</form>
		{/if}
		{#if form?.error}<p class="error small" role="alert">{form.error}</p>{/if}
	</div>

	<section>
		<h2>Asked</h2>
		<p class="prompt">{s.prompt}</p>
	</section>
	<section>
		<h2>Answered</h2>
		<article class="panel prose">{@html s.html}</article>
	</section>

	<div class="foot">
		<p>
			<a href={s.url}>Discuss on GitHub</a>
			{#if s.sourceUrl}
				<a href={s.sourceUrl} rel="nofollow noopener noreferrer">Open the original chat</a>
			{/if}
		</p>
		{#if data.own && !s.merged}
			<form
				method="POST"
				action="?/withdraw"
				{@attach enhance(({ cancel }) => {
					if (!confirm('Withdraw this entry? Its pull request will be closed.')) cancel();
				})}
			>
				<button class="btn danger"><Icon name="bin" size={18} /> Withdraw entry</button>
			</form>
		{/if}
	</div>
</div>

<style>
	header {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 1rem;
		align-items: center;
		margin: 0.8rem 0 0;
		padding: 1.5rem;
		border-radius: 18px 18px 0 0;
		color: var(--on-sign);
	}
	h1 {
		font-size: clamp(1.4rem, 3.5vw, 1.9rem);
		overflow-wrap: anywhere;
		margin-bottom: 0.3rem;
	}
	header a {
		color: inherit;
	}
	.verdict :global(.tally) {
		flex: 1 1 14rem;
	}
	.how {
		flex-basis: 100%;
	}
	.verdict {
		border-top: 0;
		border-radius: 0 0 18px 18px;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.8rem 1.5rem;
		padding: 1.1rem 1.5rem;
	}
	.verdict form {
		display: flex;
		gap: 0.5rem;
	}
	.on {
		background: var(--c);
		border-color: var(--c);
		color: var(--on-sign);
	}
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.6rem;
		margin-top: 1.8rem;
	}
	.prompt {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	article {
		max-width: none;
		padding: 1.2rem;
	}
	.foot p {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.2rem;
	}
	.foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-top: 1.5rem;
	}
</style>
