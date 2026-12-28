<script lang="ts">
	import { enhance } from '$app/forms';
	import { THEMES } from '#lib/prefs.ts';

	let { data, form } = $props();
	const THEME_NAMES = { system: 'Same as my device', light: 'Light', dark: 'Dark' };
</script>

<svelte:head><title>Settings | AU Slop Dump</title></svelte:head>

<div class="narrow">
	<h1>Settings</h1>

	<form
		class="panel"
		method="POST"
		action="?/save"
		{@attach enhance(() => ({ update }) => update({ reset: false }))}
	>
		{#if data.user}
			<label class="check">
				<input type="checkbox" name="daily" checked={data.daily} />
				<span>
					<strong>Ask me to vote once a day</strong>
					<span class="muted small">
						Up to five AI answers pop up at a random time between 9:00 and 21:00, while you have the
						site open. This applies to this browser.
					</span>
				</span>
			</label>
		{/if}
		<label class="check">
			<input type="checkbox" name="newTab" checked={data.prefs.newTab} />
			<strong>Open files in a new tab</strong>
		</label>
		<label class="field">
			<span>My degree</span>
			<span class="muted small hint">
				Listed first on the front page, and its courses come first when you vote.
			</span>
			<select name="degree" value={data.prefs.degree ?? ''}>
				<option value="">No preference</option>
				{#each data.degrees as d (d.id)}<option value={d.id}>{d.name}</option>{/each}
			</select>
		</label>
		<label class="field">
			<span>Colours</span>
			<select name="theme" value={data.prefs.theme}>
				{#each THEMES as t (t)}<option value={t}>{THEME_NAMES[t]}</option>{/each}
			</select>
		</label>
		<div class="save">
			<button class="btn primary">Save settings</button>
			<span aria-live="polite">{form?.saved ? 'Settings saved' : ''}</span>
		</div>
	</form>

	{#if data.user}
		<section>
			<h2>Account</h2>
			<p>
				Signed in through GitHub as <strong>{data.user.login}</strong>. This site keeps no database: your
				sign-in lives in an encrypted cookie in this browser. What you post and how you vote is stored on
				GitHub, where everyone can see it.
			</p>
			<form method="POST" action="?/signOut" {@attach enhance()}>
				<button class="btn">Sign out</button>
			</form>
		</section>
	{:else}
		<p class="muted out">
			<a href="/auth/login?next=/settings" data-sveltekit-reload>Sign in with GitHub</a> to vote and to
			choose whether you get a daily voting prompt.
		</p>
	{/if}
</div>

<style>
	h1 {
		margin-bottom: 1.2rem;
	}
	form.panel {
		display: grid;
		gap: 1.3rem;
		padding: 1.3rem;
	}
	.check {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.8rem;
		align-items: start;
	}
	.check input {
		margin-top: 0.15rem;
	}
	.check span span {
		display: block;
	}
	.field .hint {
		font-weight: 400;
	}
	.save {
		display: flex;
		align-items: center;
		gap: 1rem;
	}
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.9rem;
		margin-top: 2.2rem;
	}
	.out {
		margin-top: 1.3rem;
	}
</style>
