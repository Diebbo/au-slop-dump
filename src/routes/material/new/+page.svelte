<script lang="ts">
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	let sending = $state(false);
	let draft = $derived(form && 'draft' in form ? form.draft : null);
</script>

<svelte:head><title>Add material | AU Slop Dump</title></svelte:head>

<div class="narrow">
	<h1>Add material</h1>
	{#if form && 'opened' in form && form.opened}
		<p class="lead">
			Your files are in a pull request. They appear on the course page once someone has looked at them
			and merged it.
		</p>
		<a class="btn primary" href={form.opened}>See the pull request</a>
	{:else}
		<p class="muted lead">
			For things people made: your notes, solutions and old exams. This opens a public pull request on
			GitHub. Only add files you may share, so no scanned books or slides without permission.
		</p>
		<form
			method="POST"
			enctype="multipart/form-data"
			{@attach enhance(() => {
				sending = true;
				return async ({ update }) => {
					await update({ reset: false });
					sending = false;
				};
			})}
		>
			<label class="field">
				<span>Course</span>
				<select name="course" value={draft?.course ?? data.course} required>
					<option value="">Pick a course</option>
					{#each data.courses as c (c.url)}<option value={c.url}>{c.name}</option>{/each}
				</select>
			</label>
			<label class="field">
				<span>Folder (optional)</span>
				<input
					name="folder"
					value={draft?.folder ?? data.folder}
					maxlength="200"
					placeholder="exams/2025"
				/>
			</label>
			<label class="field">
				<span>Files</span>
				<span class="muted small hint">Up to 20 files, 10 MB together.</span>
				<input name="files" type="file" multiple required />
			</label>
			<label class="field">
				<span>Note for the reviewer (optional)</span>
				<textarea name="note" rows="3" maxlength="2000" value={draft?.note ?? ''}></textarea>
			</label>
			{#if form && 'message' in form}<p class="error" role="alert">{form.message}</p>{/if}
			<button class="btn primary" disabled={sending}>
				{sending ? 'One moment' : 'Open pull request'}
			</button>
		</form>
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
	.field .hint {
		font-weight: 400;
	}
	form > .btn {
		justify-self: start;
	}
</style>
