<script lang="ts">
	import { enhance } from '$app/forms';
	import { KINDS } from '#lib/kinds.ts';
	import { VOTES_TO_RANK } from '#lib/rank.ts';

	let { data, form } = $props();

	let errors = $derived<Record<string, string | undefined>>(form?.errors ?? {});
	let draft = $derived(form?.draft);
	let preview = $derived(form && 'preview' in form ? form.preview : null);
	let sending = $state(false);
</script>

<svelte:head><title>Add an AI answer | AU Slop Dump</title></svelte:head>

{#snippet problem(name: string)}
	{#if errors[name]}<span class="error small" id="{name}-error">{errors[name]}</span>{/if}
{/snippet}

<div class="narrow">
	<h1>Add an AI answer</h1>
	<p class="muted lead">
		Post what you asked and what came back, good or bad. It opens a public pull request on GitHub,
		where others vote on whether it is worth reading. It joins the ranking after {VOTES_TO_RANK} votes.
		Leave out personal details and anything from an exam or hand-in that is still open.
	</p>

	<form
		method="POST"
		action="?/publish"
		{@attach enhance(() => {
			sending = true;
			return async ({ update }) => {
				await update({ reset: false });
				sending = false;
			};
		})}
	>
		<label class="field">
			<span>Title</span>
			<input
				name="title"
				value={draft?.title ?? ''}
				maxlength={data.limits.title}
				required
				aria-describedby="title-error"
			/>
			{@render problem('title')}
		</label>
		<div class="pair">
			<label class="field">
				<span>Course</span>
				<select name="course" value={draft?.course ?? data.course} required>
					<option value="">Pick a course</option>
					{#each data.courses as c (c.url)}<option value={c.url}>{c.name}</option>{/each}
				</select>
				{@render problem('course')}
			</label>
			<label class="field">
				<span>Kind</span>
				<select name="kind" value={draft?.kind ?? ''} required>
					<option value="">Pick a kind</option>
					{#each Object.entries(KINDS) as [k, name] (k)}<option value={k}>{name}</option>{/each}
				</select>
				{@render problem('kind')}
			</label>
		</div>
		<label class="field">
			<span>What you asked</span>
			<textarea name="prompt" rows="4" maxlength={data.limits.prompt} required value={draft?.prompt ?? ''}
			></textarea>
			{@render problem('prompt')}
		</label>
		<label class="field">
			<span>What it answered</span>
			<span class="muted small hint">Markdown and LaTeX both work, as copied from the chat.</span>
			<textarea name="body" rows="14" maxlength={data.limits.body} required value={draft?.body ?? ''}
			></textarea>
			{@render problem('body')}
		</label>
		<div class="pair">
			<label class="field">
				<span>Model or tool</span>
				<input
					name="model"
					value={draft?.model ?? ''}
					maxlength={data.limits.model}
					required
					placeholder="As shown in the chat"
				/>
				{@render problem('model')}
			</label>
			<label class="field">
				<span>Link to the chat (optional)</span>
				<input name="sourceUrl" type="url" value={draft?.sourceUrl ?? ''} maxlength={data.limits.sourceUrl} />
				{@render problem('sourceUrl')}
			</label>
		</div>
		{#if errors.form}<p class="error" role="alert">{errors.form}</p>{/if}
		<div class="actions">
			<button class="btn primary" disabled={sending}>{sending ? 'One moment' : 'Open pull request'}</button>
			<button class="btn" formaction="?/preview" formnovalidate disabled={sending}>Preview</button>
		</div>
	</form>

	{#if preview !== null}
		<section aria-labelledby="preview">
			<h2 id="preview">Preview</h2>
			<article class="panel prose">
				{#if preview}{@html preview}{:else}<p class="muted">The answer is still empty.</p>{/if}
			</article>
		</section>
	{/if}
</div>

<style>
	.lead {
		margin: 0.7rem 0 1.6rem;
	}
	form {
		display: grid;
		gap: 1.2rem;
	}
	.pair {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(15rem, 100%), 1fr));
		gap: 1.2rem 1rem;
		align-items: start;
	}
	.field .hint {
		font-weight: 400;
	}
	.actions {
		display: flex;
		gap: 0.7rem;
	}
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.7rem;
		margin-top: 2rem;
	}
	article {
		max-width: none;
		padding: 1.2rem;
	}
</style>
