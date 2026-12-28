<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import DailyPrompt from '#lib/components/DailyPrompt.svelte';
	import Icon from '#lib/components/Icon.svelte';

	let { data, children } = $props();

	let path = $derived(page.url.pathname);
	let loginHref = $derived(`/auth/login?next=${encodeURIComponent(path + page.url.search)}`);

	// The server sets this on first paint; this keeps it right after saving settings.
	$effect(() => {
		document.documentElement.dataset.theme = data.prefs.theme;
	});

	const current = (active: boolean) => (active ? 'page' : undefined);
</script>

<header>
	<div class="inner">
		<a class="brand" href="/">
			<img src="/favicon.svg" alt="" width="30" height="30" />
			<span>AU Slop Dump</span>
		</a>
		<nav aria-label="Main">
			<a href="/" aria-current={current(path === '/' || path.startsWith('/courses'))}>Courses</a>
			<a href="/slop" aria-current={current(path.startsWith('/slop'))}>AI slop</a>
			<a href="/vote" aria-current={current(path === '/vote')}>
				Vote{#await data.pending then n}{#if n}<span class="count">{n > 99 ? '99+' : n}</span>{/if}{/await}
			</a>
			<a href="/settings" aria-current={current(path === '/settings')}>Settings</a>
		</nav>
		{#if data.user}
			<a class="who small" href="/settings">
				{#if data.user.avatarUrl}
					<img src={data.user.avatarUrl} alt="" width="26" height="26" />
				{/if}
				<span>{data.user.login}</span>
			</a>
		{:else}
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
	<p>
		Modelled on <a href="https://github.com/cartabinaria/dynamik">dynamik</a> by CartaBinaria, Bologna.
	</p>
</footer>

{#if data.user && data.daily}
	<DailyPrompt />
{/if}

<style>
	header {
		background: var(--surface);
		border-bottom: 1px solid var(--line);
	}
	.inner {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0 1.5rem;
		max-width: 70rem;
		min-height: 3.75rem;
		margin: 0 auto;
		padding: 0.4rem 1rem 0;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		color: var(--ink);
		font-size: 1.15rem;
		font-weight: 850;
		letter-spacing: -0.01em;
		text-decoration: none;
	}
	nav {
		display: flex;
		align-self: stretch;
	}
	nav a {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 2.75rem;
		padding: 0.2rem 0.75rem;
		border-bottom: 3px solid transparent;
		color: var(--muted);
		font-weight: 650;
		text-decoration: none;
		white-space: nowrap;
	}
	nav a:hover,
	nav a[aria-current] {
		color: var(--ink);
	}
	nav a[aria-current] {
		border-color: var(--ink);
	}
	.count {
		padding: 0.05rem 0.45rem;
		border-radius: 1rem;
		background: var(--unreadable);
		color: var(--on-sign);
		font-size: 0.78rem;
		line-height: 1.4;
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
		color: var(--ink);
		font-weight: 650;
		text-decoration: none;
	}
	.who img {
		border-radius: 50%;
	}
	.signin {
		min-height: 2.4rem;
		margin-bottom: 0.4rem;
		white-space: nowrap;
	}
	footer {
		max-width: 70rem;
		margin: 0 auto;
		padding: 1.2rem 1rem 2.5rem;
		border-top: 1px solid var(--line);
		display: grid;
		gap: 0.3rem;
	}
	@media (max-width: 46rem) {
		nav {
			order: 3;
			width: calc(100% + 1.5rem);
			margin-inline: -0.75rem;
			justify-content: space-between;
		}
	}
</style>
