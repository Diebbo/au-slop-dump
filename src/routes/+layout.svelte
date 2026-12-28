<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import Bin from '#lib/components/Bin.svelte';
	import DailyPrompt from '#lib/components/DailyPrompt.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { STATIC, to, voteUrl } from '#lib/site.ts';

	let { data, children } = $props();

	let path = $derived(page.url.pathname.slice(to('').length));
	let loginHref = $derived(STATIC ? '' : `/auth/login?next=${encodeURIComponent(path + page.url.search)}`);

	// The server sets this on first paint; this keeps it right after saving settings.
	$effect(() => {
		document.documentElement.dataset.theme = data.prefs.theme;
	});

	const current = (active: boolean) => (active ? 'page' : undefined);
</script>

<header>
	<div class="inner">
		<a class="brand" href={to('/')}>
			<Bin mark="check" size={30} />
			<span>AU Slop Dump</span>
		</a>
		<nav aria-label="Main">
			<a href={to('/')} aria-current={current(path === '/' || path.startsWith('/courses'))}>Courses</a>
			<a href={to('/slop')} aria-current={current(path.startsWith('/slop'))}>AI slop</a>
			<a href={voteUrl} aria-current={current(path === '/vote')}>
				Vote{#await data.pending then n}{#if n}<span class="count">{n > 99 ? '99+' : n}</span>{/if}{/await}
			</a>
			{#if !STATIC}
				<a href="/settings" aria-current={current(path === '/settings')}>Settings</a>
			{/if}
		</nav>
		{#if data.user}
			<a class="who small" href="/settings">
				{#if data.user.avatarUrl}
					<img src={data.user.avatarUrl} alt="" width="26" height="26" />
				{/if}
				<span>{data.user.login}</span>
			</a>
		{:else if !STATIC}
			<!-- Reload: the target is a server redirect to GitHub, not a page. -->
			<a class="btn signin" href={loginHref} data-sveltekit-reload data-sveltekit-preload-data="off">
				<Icon name="github" size={18} /> Sign in
			</a>
		{/if}
	</div>
</header>

<main>{@render children()}</main>

<footer class="small muted">
	<p>
		Made by students, not affiliated with Aarhus University. Nothing here is checked by teachers, and
		AI answers can be wrong even when voted useful.
	</p>
	{#if STATIC}
		<p>
			This is a read-only copy. Votes are cast on GitHub and usually show up here within half an hour.
		</p>
	{/if}
	<p>
		Modelled on <a href="https://github.com/cartabinaria/dynamik">dynamik</a> by CartaBinaria, Bologna.
	</p>
</footer>

{#if data.user && data.daily}
	<DailyPrompt />
{/if}

<style>
	header {
		background: var(--brand);
		color: #fff;
	}
	header :focus-visible {
		outline-color: var(--signal);
	}
	.inner {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.2rem 1.8rem;
		max-width: 76rem;
		min-height: 4.4rem;
		margin: 0 auto;
		padding: 0.6rem 1.25rem;
	}
	header a {
		color: #fff;
		text-decoration: none;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-size: 1.25rem;
		font-weight: 900;
		letter-spacing: -0.02em;
	}
	.brand :global(svg) {
		--bin-mark: var(--brand);
	}
	nav {
		display: flex;
		gap: 0.25rem;
	}
	nav a {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		min-height: 2.6rem;
		padding: 0.2rem 0.95rem;
		border-radius: 2rem;
		font-weight: 650;
		white-space: nowrap;
	}
	nav a:hover {
		background: rgb(255 255 255 / 0.14);
	}
	nav a[aria-current] {
		background: rgb(255 255 255 / 0.2);
	}
	.count {
		padding: 0.05rem 0.5rem;
		border-radius: 1rem;
		background: var(--signal);
		color: var(--on-signal);
		font-size: 0.8rem;
		font-weight: 800;
		line-height: 1.45;
		font-variant-numeric: tabular-nums;
	}
	.who,
	.signin {
		margin-left: auto;
	}
	.who {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-weight: 650;
	}
	.who img {
		border-radius: 50%;
	}
	.signin {
		min-height: 2.5rem;
		border-color: rgb(255 255 255 / 0.5);
		background: none;
	}
	.signin:hover {
		border-color: #fff;
	}
	footer {
		max-width: 76rem;
		margin: 0 auto;
		padding: 1.4rem 1.25rem 3rem;
		border-top: 1px solid var(--line);
		display: grid;
		gap: 0.3rem;
	}
	@media (max-width: 46rem) {
		nav {
			order: 3;
			width: calc(100% + 1rem);
			margin-inline: -0.5rem;
			justify-content: space-between;
			gap: 0;
		}
		nav a {
			padding-inline: 0.7rem;
		}
	}
</style>
